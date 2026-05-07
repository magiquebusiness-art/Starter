const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const DASHSCOPE_KEY = env.DASHSCOPE_KEY || ""
    if (!DASHSCOPE_KEY) {
      return new Response(JSON.stringify({ success: false, error: "Clé API DashScope non configurée." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const body   = await request.json()
    const prompt = body.prompt || ""
    const model  = body.model  || "wan2.7-image"
    const sizeSpec = body.size || "2K"
    const format = body.format || ""
    const n      = Math.min(body.n || 1, 4)

    if (!prompt) {
      return new Response(JSON.stringify({ success: false, error: "Prompt requis." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const DASHSCOPE_BASE = "https://dashscope-intl.aliyuncs.com/api/v1"
    const endpoint = `${DASHSCOPE_BASE}/services/aigc/multimodal-generation/generation`

    let finalSize = sizeSpec
    if (format) {
      const IMG_SIZE_MAP = {
        "1K": { "1:1": "1024*1024", "4:5": "896*1120", "9:16": "768*1344", "16:9": "1344*768" },
        "2K": { "1:1": "2048*2048", "4:5": "1792*2240", "9:16": "1536*2688", "16:9": "2688*1536" },
        "4K": { "1:1": "4096*4096", "4:5": "3584*4480", "9:16": "3072*5376", "16:9": "5376*3072" }
      }
      const group = IMG_SIZE_MAP[sizeSpec] || IMG_SIZE_MAP["2K"]
      finalSize = group[format] || sizeSpec
    }

    console.log("[WAN-IMG] Génération:", model, "| size:", finalSize, "| format:", format || "auto", "| n:", n, "|", prompt.substring(0, 60))

    const payload = {
      model: model,
      input: {
        messages: [
          {
            role: "user",
            content: [
              { text: prompt }
            ]
          }
        ]
      },
      parameters: {
        size: finalSize,
        n: n,
        watermark: false
      }
    }

    if (model === "wan2.7-image-pro") {
      payload.parameters.thinking_mode = true
    }

    const imgRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${DASHSCOPE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    })

    const imgData = await imgRes.json()

    if (!imgRes.ok) {
      console.error("[WAN-IMG] Erreur:", JSON.stringify(imgData))
      return new Response(JSON.stringify({
        success: false,
        error: imgData.message || "Erreur lors de la génération d'image"
      }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const choices = imgData.output?.choices || []
    const images = []
    for (const choice of choices) {
      const content = choice.message?.content || []
      for (const item of content) {
        if (item.image) images.push(item.image)
      }
    }

    if (!images.length) {
      console.error("[WAN-IMG] Pas d'images dans la réponse:", JSON.stringify(imgData))
      return new Response(JSON.stringify({
        success: false,
        error: imgData.output?.choices?.[0]?.message?.content?.[0]?.text || "Aucune image générée — essaie un autre prompt"
      }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    console.log("[WAN-IMG] OK:", images.length, "image(s) générée(s)")

    return new Response(JSON.stringify({
      success: true,
      images: images
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    console.error("[WAN-IMG] Erreur serveur:", e.message)
    return new Response(JSON.stringify({ success: false, error: "Erreur serveur : " + e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
