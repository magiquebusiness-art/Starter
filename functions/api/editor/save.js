const corsHeaders = {
  "Access-Control-Origin": "*",
  "Access-Control-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body  = await request.json()
    const token = body.token || ""

    if (!token) {
      return new Response(JSON.stringify({ success: false, error: "Non autorisé." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const email = await env.USERS_KV.get("session:" + token)
    if (!email) {
      return new Response(JSON.stringify({ success: false, error: "Session expirée." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const draftId = body.id || ("draft_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8))
    const name     = body.name || "Ma page"

    const draftData = {
      id: draftId,
      name: name,
      canvasHTML: body.canvasHTML || "",
      canvasStyle: body.canvasStyle || "",
      seo: body.seo || {},
      date: new Date().toISOString()
    }

    await env.USERS_KV.put(
      "editor:" + email + ":" + draftId,
      JSON.stringify(draftData)
    )

    return new Response(JSON.stringify({ success: true, id: draftId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
