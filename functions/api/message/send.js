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
    const body        = await request.json()
    const token       = body.token || ""
    const messageText = body.message || ""
    const attachments = body.attachments || []

    const clientEmail = await env.USERS_KV.get("session:" + token)
    if (!clientEmail) {
      return new Response(JSON.stringify({ success: false, error: "Session expirée." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    if (!messageText && !attachments.length) {
      return new Response(JSON.stringify({ success: false, error: "Message vide." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const msgId  = "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2,6)
    const msgObj = {
      id          : msgId,
      from        : clientEmail,
      message     : messageText,
      attachments : attachments.map(a => ({ name: a.name, type: a.type })),
      date        : new Date().toISOString(),
      read        : false,
      reply       : null
    }

    await env.USERS_KV.put("msg:" + clientEmail + ":" + msgId, JSON.stringify(msgObj))

    // Notification email via Resend
    const resendKey = env.RESEND_KEY || ""
    if (resendKey) {
      const attachHtml = attachments.length
        ? "<p><strong>Pièces jointes :</strong> " + attachments.map(a => a.name).join(", ") + "</p>"
        : ""

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + resendKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from   : "Starter <onboarding@resend.dev>",
          to     : ["dianeboyer@publication-web.com"],
          subject: "Nouveau message de " + clientEmail,
          html   : `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
            <div style="background:#0F1C3F;padding:24px;border-radius:12px;color:#D6D9F0">
              <h2 style="color:#a78bfa;margin:0 0 16px">Nouveau message</h2>
              <p><strong>De :</strong> ${clientEmail}</p>
              <p><strong>Date :</strong> ${new Date().toLocaleString("fr-CA")}</p>
              <div style="background:rgba(255,255,255,0.05);padding:16px;border-radius:8px;margin:16px 0;border-left:3px solid #7B5CFF">
                <p style="margin:0;white-space:pre-wrap">${messageText}</p>
              </div>
              ${attachHtml}
              <a href="/superadmin.html"
                 style="display:inline-block;background:linear-gradient(135deg,#7B5CFF,#5A6CFF);color:#fff;padding:12px 24px;border-radius:50px;text-decoration:none;font-weight:700;margin-top:8px">
                Répondre dans le dashboard →
              </a>
            </div>
          </div>`
        })
      })
    }

    return new Response(JSON.stringify({ success: true, msgId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
