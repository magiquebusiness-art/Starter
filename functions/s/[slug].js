// NYXIA STARTER — Pages Function — GET /s/:slug
// Sert le site HTML genere depuis le KV namespace

export async function onRequest(context) {
  const { request, env, params } = context;

  if (request.method !== 'GET') {
    return new Response('Method not allowed', { status: 405 });
  }

  const slug = params.slug;

  if (!slug) {
    return new Response('Not found', { status: 404 });
  }

  // Lire le HTML depuis KV
  if (!env.NYXIA_KV) {
    return new Response('KV not configured', { status: 500 });
  }

  const html = await env.NYXIA_KV.get('site:' + slug);

  if (!html) {
    return new Response(
      '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Non trouve</title></head><body style="background:#050810;color:#8891B8;font-family:Outfit,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center"><div><p style="font-size:48px;margin-bottom:16px">404</p><p>Ce site n\'existe pas ou a expire.</p><p style="margin-top:12px;font-size:13px"><a href="/" style="color:#7B5CFF;text-decoration:none">Retour a NyXia</a></p></div></body></html>',
      { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  });
}
