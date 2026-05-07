const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function onRequestOptions() {
  return new Response(null, { headers: corsHeaders });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const slug = url.pathname.replace("/site/", "").split("/")[0]
  if (!slug) {
    return new Response("Site introuvable.", { status: 404, headers: { "Content-Type": "text/plain" } })
  }
  const html = await env.USERS_KV.get("site:" + slug)
  if (!html) {
    return new Response("Site introuvable.", { status: 404, headers: { "Content-Type": "text/plain" } })
  }
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" }
  })
}
