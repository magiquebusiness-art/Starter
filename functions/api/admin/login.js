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
    const body     = await request.json()
    const email    = (body.email    || "").toLowerCase().trim()
    const password = (body.password || "").trim()

    const adminEmail = "dianeboyer@publication-web.com"
    // Vérifie si le mot de passe a été changé via le dashboard (stocké en KV)
    const storedAdminHash = await env.USERS_KV.get("admin_password_hash")
    const adminHash = storedAdminHash || env.ADMIN_PASSWORD_HASH || "c735d2fa9d5e48c502c081126f978da584875957ee9853b3300ab0e4d44569af"

    if (email !== adminEmail.toLowerCase()) {
      return new Response(JSON.stringify({ success: false, error: "Accès refusé." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const encoder    = new TextEncoder()
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(password))
    const hashHex    = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2,"0")).join("")

    if (hashHex !== adminHash) {
      return new Response(JSON.stringify({ success: false, error: "Accès refusé." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const tokenBuf = await crypto.subtle.digest("SHA-256", encoder.encode("admin:" + email + Date.now()))
    const token    = Array.from(new Uint8Array(tokenBuf)).map(b => b.toString(16).padStart(2,"0")).join("")
    await env.USERS_KV.put("admin_session:" + token, email, { expirationTtl: 28800 })

    return new Response(JSON.stringify({ success: true, token }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: "Erreur serveur." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
