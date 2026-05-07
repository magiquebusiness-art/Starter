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
    const body  = await request.json()
    const query = body.prompt || "nature"
    const orientation = (body.width > body.height) ? "landscape"
                      : (body.width < body.height) ? "portrait" : "square"

    let pexelsRes = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=8&orientation=${orientation}`,
      { headers: { "Authorization": env.PEXELS_KEY } }
    )
    let pexelsData = await pexelsRes.json()

    if (!pexelsData.photos || pexelsData.photos.length === 0) {
      pexelsRes = await fetch(
        `https://api.pexels.com/v1/search?query=abstract+luxury&per_page=5`,
        { headers: { "Authorization": env.PEXELS_KEY } }
      )
      pexelsData = await pexelsRes.json()
    }

    if (!pexelsData.photos || pexelsData.photos.length === 0) {
      return new Response(JSON.stringify({ error: "Aucune photo trouvée" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const photo  = pexelsData.photos[Math.floor(Math.random() * pexelsData.photos.length)]
    const imgUrl = photo.src.large2x || photo.src.large || photo.src.original

    const imgRes = await fetch(imgUrl)
    if (!imgRes.ok) throw new Error("Fetch image échoué")

    const buffer = await imgRes.arrayBuffer()
    const bytes  = new Uint8Array(buffer)
    let binary   = ""
    bytes.forEach(b => binary += String.fromCharCode(b))
    const contentType = imgRes.headers.get("content-type") || "image/jpeg"

    return new Response(JSON.stringify({
      success      : true,
      dataUrl      : `data:${contentType};base64,${btoa(binary)}`,
      photographer : photo.photographer,
      pexelsUrl    : photo.url,
      alt          : photo.alt || query
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
