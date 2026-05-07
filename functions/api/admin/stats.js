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
    const body = await request.json();
    if (!await checkAdmin(env, body.token)) {
      return new Response(JSON.stringify({ success: false, error: "Non autorisé." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const list = await env.USERS_KV.list();
    let proCount = 0;
    let activeCount = 0;
    let siteCount = 0;

    for (const key of list.keys) {
      if (key.name.startsWith("site:")) siteCount++;
      if (key.name.includes("@") && !key.name.startsWith("session:") && !key.name.startsWith("admin_session:") && !key.name.startsWith("disabled:") && !key.name.startsWith("msg:") && !key.name.startsWith("admin_") && !key.name.startsWith("firstname:") && !key.name.startsWith("products:") && !key.name.startsWith("editor:")) {
        activeCount++;
        const products = await env.USERS_KV.get("products:" + key.name);
        try { if (JSON.parse(products || '[]').includes('pro')) proCount++; } catch(e) { proCount++; }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      stats: { pro: proCount, sites: siteCount, active: activeCount, accounts: activeCount }
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
}
