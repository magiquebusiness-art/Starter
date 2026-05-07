const corsHeaders = {
  "Access-Control-Origin": "*",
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

    const list = await env.USERS_KV.list({ prefix: "editor:" + email + ":" })
    const drafts = []

    for (const key of list.keys) {
      const val = await env.USERS_KV.get(key.name)
      if (val) {
        try { drafts.push(JSON.parse(val)) } catch(e) {}
      }
    }

    drafts.sort((a, b) => new Date(b.date) - new Date(a.date))

    return new Response(JSON.stringify({ success: true, drafts }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
