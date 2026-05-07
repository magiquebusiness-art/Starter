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

    let pexelsRes = await fetch(
      `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=8&orientation=landscape`,
      { headers: { "Authorization": env.PEXELS_KEY } }
    )
    let pexelsData = await pexelsRes.json()

    if (!pexelsData.videos || pexelsData.videos.length === 0) {
      pexelsRes = await fetch(
        `https://api.pexels.com/videos/search?query=luxury+cinematic&per_page=5`,
        { headers: { "Authorization": env.PEXELS_KEY } }
      )
      pexelsData = await pexelsRes.json()
    }

    if (!pexelsData.videos || pexelsData.videos.length === 0) {
      return new Response(JSON.stringify({ error: "Aucune vidéo trouvée" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const video = pexelsData.videos[Math.floor(Math.random() * pexelsData.videos.length)]

    const files   = video.video_files || []
    const sorted  = files.sort((a, b) => (b.width || 0) - (a.width || 0))
    const best    = sorted.find(f => f.quality === "hd") || sorted[0]
    const preview = sorted.find(f => f.quality === "sd") || sorted[sorted.length - 1]

    return new Response(JSON.stringify({
      success      : true,
      videoUrl     : best?.link || "",
      previewUrl   : preview?.link || best?.link || "",
      width        : best?.width || 1920,
      height       : best?.height || 1080,
      duration     : video.duration,
      photographer : video.user?.name || "Pexels",
      pexelsUrl    : video.url,
      thumbnail    : video.image
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
