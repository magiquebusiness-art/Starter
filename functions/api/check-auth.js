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
    const token = body.token || ""
    if (!token) {
      return new Response(JSON.stringify({ valid: false }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }
    const email = await env.USERS_KV.get("session:" + token)
    const firstname = email ? (await env.USERS_KV.get("firstname:" + email) || "") : ""
    return new Response(JSON.stringify({ valid: !!email, email, firstname }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ valid: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
