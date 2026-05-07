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

    if (!email || !password) {
      return new Response(JSON.stringify({ success: false, error: "Email et mot de passe requis." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    // Vérifie si le compte est désactivé
    const isDisabled = await env.USERS_KV.get("disabled:" + email)
    if (isDisabled) {
      return new Response(JSON.stringify({ success: false, error: "Compte désactivé. Contacte le support." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    // Récupère le hash stocké pour cet email
    const stored = await env.USERS_KV.get(email)
    if (!stored) {
      return new Response(JSON.stringify({ success: false, error: "Identifiants incorrects." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    // Compare le mot de passe (hash SHA-256)
    const encoder    = new TextEncoder()
    const data       = encoder.encode(password)
    const hashBuffer = await crypto.subtle.digest("SHA-256", data)
    const hashArray  = Array.from(new Uint8Array(hashBuffer))
    const hashHex    = hashArray.map(b => b.toString(16).padStart(2, "0")).join("")

    if (hashHex !== stored) {
      return new Response(JSON.stringify({ success: false, error: "Identifiants incorrects." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    // Génère un token de session
    const tokenData  = encoder.encode(email + Date.now() + Math.random())
    const tokenBuf   = await crypto.subtle.digest("SHA-256", tokenData)
    const tokenArray = Array.from(new Uint8Array(tokenBuf))
    const token      = tokenArray.map(b => b.toString(16).padStart(2, "0")).join("")

    // Stocke le token avec expiration 8h
    await env.USERS_KV.put("session:" + token, email, { expirationTtl: 28800 })

    return new Response(JSON.stringify({ success: true, token }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: "Erreur serveur." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
