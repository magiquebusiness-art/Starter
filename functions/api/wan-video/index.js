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

    const body       = await request.json()
    const prompt     = body.prompt     || ""
    const model      = body.model      || "wan2.6-t2v"
    const resolution = body.resolution || "720p"
    const duration   = body.duration   || 5
    const mode       = body.mode       || "t2v"
    const imageB64   = body.image_base64 || ""

    if (!prompt) {
      return new Response(JSON.stringify({ success: false, error: "Prompt requis." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    if (mode === "i2v" && !imageB64) {
      return new Response(JSON.stringify({ success: false, error: "Image requise pour le mode Image → Vidéo." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const DASHSCOPE_BASE = "https://dashscope-intl.aliyuncs.com/api/v1"

    const format = body.format || "16:9"
    const SIZE_MAP = {
      "480p":  { "16:9": "832*480",   "9:16": "480*832",   "1:1": "624*624" },
      "720p":  { "16:9": "1280*720",  "9:16": "720*1280",  "1:1": "960*960" },
      "1080p": { "16:9": "1920*1080", "9:16": "1080*1920", "1:1": "1440*1440" }
    }
    const sizeGroup = SIZE_MAP[resolution] || SIZE_MAP["720p"]
    const size = sizeGroup[format] || sizeGroup["16:9"]

    let endpoint, payload

    if (mode === "i2v") {
      endpoint = `${DASHSCOPE_BASE}/services/aigc/video-generation/video-synthesis`

      let imgUrlValue = imageB64
      if (imageB64 && !imageB64.startsWith("data:") && !imageB64.startsWith("http")) {
        imgUrlValue = "data:image/jpeg;base64," + imageB64
      }

      console.log("[WAN-I2V] Image format:", imgUrlValue.substring(0, 30) + "...", "| Taille:", Math.round(imgUrlValue.length / 1024) + "KB")

      payload = {
        model: model || "wan2.6-i2v-flash",
        input: {
          prompt: prompt,
          img_url: imgUrlValue
        },
        parameters: {
          resolution: resolution.toUpperCase(),
          prompt_extend: true,
          watermark: false,
          duration: parseInt(duration)
        }
      }
    } else {
      endpoint = `${DASHSCOPE_BASE}/services/aigc/video-generation/video-synthesis`
      payload = {
        model: model || "wan2.6-t2v",
        input: {
          prompt: prompt
        },
        parameters: {
          size: size,
          prompt_extend: true,
          watermark: false,
          duration: parseInt(duration)
        }
      }
    }

    console.log("[WAN] Soumission:", model, "| size:", size, "|", prompt.substring(0, 60))

    const wanRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${DASHSCOPE_KEY}`,
        "Content-Type": "application/json",
        "X-DashScope-Async": "enable"
      },
      body: JSON.stringify(payload)
    })

    const wanData = await wanRes.json()

    if (!wanRes.ok || !wanData.output || !wanData.output.task_id) {
      console.error("[WAN] Erreur:", JSON.stringify(wanData))
      return new Response(JSON.stringify({
        success: false,
        error: wanData.message || wanData.output?.message || "Erreur lors de la génération vidéo"
      }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    console.log("[WAN] Tâche créée:", wanData.output.task_id)

    return new Response(JSON.stringify({
      success: true,
      taskId: wanData.output.task_id,
      status: wanData.output.task_status
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    console.error("[WAN] Erreur serveur:", e.message)
    return new Response(JSON.stringify({ success: false, error: "Erreur serveur : " + e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
