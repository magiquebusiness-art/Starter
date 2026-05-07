// Alias for /api/admin/accounts — returns same data as /api/admin/users
// but in the format expected by superadmin.html (accounts array)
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
    const list = await env.USERS_KV.list()
    const accounts = []
    for (const key of list.keys) {
      if (!key.name.startsWith("session:") && !key.name.startsWith("admin_session:") && !key.name.startsWith("disabled:") && !key.name.startsWith("msg:") && !key.name.startsWith("admin_password") && !key.name.startsWith("firstname:") && !key.name.startsWith("editor:") && !key.name.startsWith("site:") && key.name.includes("@")) {
        const disabled = await env.USERS_KV.get("disabled:" + key.name)
        const firstname = await env.USERS_KV.get("firstname:" + key.name) || ""
        const products = await env.USERS_KV.get("products:" + key.name)
        let productList = []
        try { productList = products ? JSON.parse(products) : []; } catch(e) {}
        accounts.push({
          email: key.name,
          name: firstname || key.name.split("@")[0],
          firstname,
          disabled: !!disabled,
          status: disabled ? "suspended" : "active",
          products: productList.length ? productList : ["pro"],
          plan: productList[0] || "pro",
          createdAt: new Date().toISOString()
        })
      }
    }
    return new Response(JSON.stringify({ success: true, accounts }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } })
  } catch(e) {
    return new Response(JSON.stringify({ success: false, error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
}
