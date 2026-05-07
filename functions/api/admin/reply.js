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

    const msgKey = "msg:" + body.clientEmail + ":" + body.msgId
    const val    = await env.USERS_KV.get(msgKey)
    if (!val) {
      return new Response(JSON.stringify({ success: false, error: "Message introuvable." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const msgObj   = JSON.parse(val)
    msgObj.reply   = body.reply
    msgObj.read    = true
    msgObj.replyDate = new Date().toISOString()
    await env.USERS_KV.put(msgKey, JSON.stringify(msgObj))

    // Notification email au client
    const resendKey = env.RESEND_KEY || ""
    if (resendKey) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + resendKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from   : "Starter <onboarding@resend.dev>",
          to     : [body.clientEmail],
          subject: "Nouvelle réponse — Starter",
          html   : `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
            <div style="background:#0F1C3F;padding:24px;border-radius:12px;color:#D6D9F0">
              <h2 style="color:#a78bfa;margin:0 0 16px">Réponse de l'administrateur</h2>
              <p style="color:#8891B8;margin-bottom:16px">Tu avais écrit :</p>
              <div style="background:rgba(255,255,255,0.04);padding:12px;border-radius:8px;margin-bottom:16px;border-left:2px solid #4a5278">
                <p style="margin:0;color:#8891B8;font-style:italic;white-space:pre-wrap">${msgObj.message}</p>
              </div>
              <p style="color:#8891B8;margin-bottom:8px">Réponse :</p>
              <div style="background:rgba(123,92,255,0.1);padding:16px;border-radius:8px;border-left:3px solid #7B5CFF">
                <p style="margin:0;white-space:pre-wrap">${body.reply}</p>
              </div>
              <a href="/dashboard.html"
                 style="display:inline-block;background:linear-gradient(135deg,#7B5CFF,#5A6CFF);color:#fff;padding:12px 24px;border-radius:50px;text-decoration:none;font-weight:700;margin-top:16px">
                Ouvrir mon espace →
              </a>
            </div>
          </div>`
        })
      })
    }

    return new Response(JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
