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
    const id    = body.id    || ""

    if (!token) {
      return new Response(JSON.stringify({ success: false, error: "Non autorisé." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const email = await env.USERS_KV.get("session:" + token)
    if (!email) {
      return new Response(JSON.stringify({ success: false, error: "Session expirée." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    if (!id) {
      return new Response(JSON.stringify({ success: false, error: "ID requis." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const val = await env.USERS_KV.get("editor:" + email + ":" + id)
    if (!val) {
      return new Response(JSON.stringify({ success: false, error: "Brouillon introuvable." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    return new Response(JSON.stringify({ success: true, draft: JSON.parse(val) }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
