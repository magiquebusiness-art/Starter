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
    const taskId = body.taskId || ""

    if (!taskId) {
      return new Response(JSON.stringify({ success: false, error: "taskId requis." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const DASHSCOPE_BASE = "https://dashscope-intl.aliyuncs.com/api/v1"

    const pollRes = await fetch(`${DASHSCOPE_BASE}/tasks/${taskId}`, {
      method: "GET",
      headers: { "Authorization": `Bearer ${DASHSCOPE_KEY}` }
    })

    const pollData = await pollRes.json()

    if (!pollRes.ok || !pollData.output) {
      console.error("[WAN] Erreur polling:", JSON.stringify(pollData))
      return new Response(JSON.stringify({
        success: false,
        error: pollData.message || "Erreur lors du polling"
      }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const status   = pollData.output.task_status
    let videoUrl   = null
    let errorMsg   = null

    if (status === "SUCCEEDED") {
      videoUrl = pollData.output.video_url
        || (pollData.output.results && pollData.output.results[0] && pollData.output.results[0].url)
        || null
      console.log("[WAN] Vidéo prête:", taskId, "→", videoUrl ? videoUrl.substring(0, 80) : "URL non trouvée")
    }

    if (status === "FAILED") {
      errorMsg = pollData.output.message || pollData.output.task_metrics?.error || "Génération échouée"
      console.error("[WAN] Tâche échouée:", taskId, "|", errorMsg, "|", JSON.stringify(pollData.output))
    }

    return new Response(JSON.stringify({
      success: true,
      status: status,
      videoUrl: videoUrl,
      errorMsg: errorMsg,
      taskId: taskId
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    console.error("[WAN] Erreur polling:", e.message)
    return new Response(JSON.stringify({ success: false, error: "Erreur serveur : " + e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
