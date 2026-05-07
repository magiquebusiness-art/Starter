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
    const newPassword = (body.newPassword || "").trim()
    if (!newPassword || newPassword.length < 6) {
      return new Response(JSON.stringify({ success: false, error: "Mot de passe trop court (6 caractères min)." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }
    const encoder = new TextEncoder()
    const hashBuf = await crypto.subtle.digest("SHA-256", encoder.encode(newPassword))
    const hashHex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2,"0")).join("")
    await env.USERS_KV.put("admin_password_hash", hashHex)
    return new Response(JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
