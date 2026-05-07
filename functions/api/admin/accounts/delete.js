// Alias for /api/admin/accounts/delete
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

async function checkAdmin(env, token) {
  if (!token) return false;
  const val = await env.USERS_KV.get("admin_session:" + token);
  return !!val;
}

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json()
    if (!await checkAdmin(env, body.token)) {
      return new Response(JSON.stringify({ success: false, error: "Non autorisé." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }
    const email = (body.email || "").toLowerCase().trim()
    await env.USERS_KV.delete(email)
    await env.USERS_KV.delete("disabled:" + email)
    await env.USERS_KV.delete("firstname:" + email)
    await env.USERS_KV.delete("products:" + email)
    return new Response(JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
