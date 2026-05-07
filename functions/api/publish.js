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
    const html        = body.html        || ""
    const projectName = body.projectName || "site"

    if (!html || html.length < 100) {
      return new Response(JSON.stringify({ success: false, error: "HTML vide." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }

    const slug = projectName
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/--+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || "site"

    await env.USERS_KV.put("site:" + slug, html)

    return new Response(JSON.stringify({ success: true, slug }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })

  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
