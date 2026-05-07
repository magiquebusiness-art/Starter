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
    const body        = await request.json()
    const token       = body.token || ""
    const clientEmail = await env.USERS_KV.get("session:" + token)
    if (!clientEmail) {
      return new Response(JSON.stringify({ success: false, error: "Session expirée." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const list = await env.USERS_KV.list({ prefix: "msg:" + clientEmail + ":" })
    const messages = []
    for (const key of list.keys) {
      const val = await env.USERS_KV.get(key.name)
      if (val) messages.push(JSON.parse(val))
    }
    messages.sort((a,b) => new Date(b.date) - new Date(a.date))

    return new Response(JSON.stringify({ success: true, messages }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
