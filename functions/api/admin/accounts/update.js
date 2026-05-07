// /api/admin/accounts/update — update user account (products, status, password)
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
    if (!email) {
      return new Response(JSON.stringify({ success: false, error: "Email requis." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    // Update products
    if (body.products && Array.isArray(body.products)) {
      await env.USERS_KV.put("products:" + email, JSON.stringify(body.products))
    }

    // Update status (enable/disable)
    if (body.status === "suspended") {
      await env.USERS_KV.put("disabled:" + email, "1")
    } else if (body.status === "active") {
      await env.USERS_KV.delete("disabled:" + email)
    }

    // Update name
    if (body.name) {
      await env.USERS_KV.put("firstname:" + email, body.name)
    }

    // Update password
    if (body.password) {
      const encoder = new TextEncoder()
      const hashBuf = await crypto.subtle.digest("SHA-256", encoder.encode(body.password))
      const hashHex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2,"0")).join("")
      await env.USERS_KV.put(email, hashHex)
    }

    return new Response(JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
