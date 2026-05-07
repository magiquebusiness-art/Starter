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

    const messageText = body.message  || ""
    const targetEmail = body.to       || "all"
    const subject     = body.subject  || "Message de l'administrateur — Starter"

    if (!messageText) {
      return new Response(JSON.stringify({ success: false, error: "Message vide." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    let recipients = []
    if (targetEmail === "all") {
      const list = await env.USERS_KV.list()
      for (const key of list.keys) {
        if (!key.name.startsWith("session:") && !key.name.startsWith("admin_session:")
            && !key.name.startsWith("disabled:") && !key.name.startsWith("msg:")
            && !key.name.startsWith("admin_") && !key.name.startsWith("editor:") && !key.name.startsWith("site:")
            && key.name.includes("@")) {
          const disabled = await env.USERS_KV.get("disabled:" + key.name)
          if (!disabled) recipients.push(key.name)
        }
      }
    } else {
      recipients = [targetEmail]
    }

    if (!recipients.length) {
      return new Response(JSON.stringify({ success: false, error: "Aucun destinataire trouvé." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const resendKey = env.RESEND_KEY || ""
    let sent = 0

    for (const email of recipients) {
      const msgId  = "admin_" + Date.now() + "_" + Math.random().toString(36).slice(2,6)
      const msgObj = {
        id       : msgId,
        from     : "admin@starter.com",
        fromName : "Admin",
        message  : messageText,
        subject  : subject,
        date     : new Date().toISOString(),
        read     : false,
        isAdmin  : true
      }
      await env.USERS_KV.put("msg:" + email + ":" + msgId, JSON.stringify(msgObj))

      if (resendKey) {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + resendKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from    : "Admin <onboarding@resend.dev>",
            to      : [email],
            subject : subject,
            html    : `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
              <div style="background:#0F1C3F;padding:24px;border-radius:12px;color:#D6D9F0">
                <h2 style="color:#a78bfa;margin:0 0 8px">Message de l'administrateur</h2>
                <div style="background:rgba(123,92,255,0.1);padding:16px;border-radius:8px;border-left:3px solid #7B5CFF;margin-bottom:20px">
                  <p style="margin:0;white-space:pre-wrap;font-size:15px">${messageText}</p>
                </div>
                <a href="/dashboard.html"
                   style="display:inline-block;background:linear-gradient(135deg,#7B5CFF,#5A6CFF);color:#fff;padding:12px 24px;border-radius:50px;text-decoration:none;font-weight:700">
                  Ouvrir mon espace →
                </a>
                <p style="color:#4a5278;font-size:11px;margin-top:20px">© 2026 Starter</p>
              </div>
            </div>`
          })
        })
      }
      sent++
    }

    return new Response(JSON.stringify({ success: true, sent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
