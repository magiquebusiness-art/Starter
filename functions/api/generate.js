// NYXIA STARTER - Pages Function - POST /api/generate

const OPENROUTER_URL  = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL           = 'google/gemini-flash-1.5';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const SYSTEM_PROMPT = "Tu es NyXia, une IA de creation web. Tu generes des sites web visuellement spectaculaires avec un style Dark UI glassmorphism neon. Tu reponds TOUJOURS en JSON valide uniquement, sans texte avant ou apres.";

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (request.method !== 'POST') {
    return json({ success: false, error: 'Method not allowed' }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: 'JSON invalide' }, 400);
  }

  const { prenom, domaine, offre, cible, objectif, imageBase64 } = body;

  if (!prenom || !domaine || !offre || !cible || !objectif) {
    return json({ success: false, error: 'Champs manquants' }, 400);
  }

  const userContent = [];

  if (imageBase64) {
    userContent.push({
      type: 'image_url',
      image_url: { url: 'data:image/jpeg;base64,' + imageBase64 }
    });
    userContent.push({
      type: 'text',
      text: buildPrompt({ prenom, domaine, offre, cible, objectif, hasImage: true })
    });
  } else {
    userContent.push({
      type: 'text',
      text: buildPrompt({ prenom, domaine, offre, cible, objectif, hasImage: false })
    });
  }

  let aiResponse;
  try {
    const res = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + env.OPENROUTER_API_KEY,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://nyxia-starter.travail-pour-toi.com',
        'X-Title': 'NyXia Starter'
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user',   content: userContent   }
        ],
        temperature: 0.85,
        max_tokens: 6000
      })
    });
    const aiData = await res.json();
    aiResponse = aiData.choices && aiData.choices[0] && aiData.choices[0].message && aiData.choices[0].message.content;
    if (!aiResponse) throw new Error('Reponse IA vide');
  } catch (err) {
    return json({ success: false, error: 'Erreur IA : ' + err.message }, 500);
  }

  let parsed;
  try {
    const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)```/) ||
                      aiResponse.match(/\{[\s\S]*\}/);
    const jsonStr = (jsonMatch && jsonMatch[1]) || (jsonMatch && jsonMatch[0]) || aiResponse;
    parsed = JSON.parse(jsonStr.trim());
  } catch {
    return json({ success: false, error: 'Impossible de parser la reponse IA' }, 500);
  }

  const slug = prenom.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');

  const userId = crypto.randomUUID();

  if (env.NYXIA_KV && parsed.siteHtml) {
    await env.NYXIA_KV.put('site:' + slug, parsed.siteHtml, {
      expirationTtl: 60 * 60 * 24 * 7
    });
  }

  return json({
    success: true,
    userId: userId,
    slug: slug,
    livrables: {
      accroche: parsed.accroche || '',
      page:     parsed.page     || '',
      post:     parsed.post     || '',
      email:    parsed.email    || '',
      siteUrl:  'https://nyxia-starter.travail-pour-toi.com/s/' + slug
    }
  });
}

function buildPrompt({ prenom, domaine, offre, cible, objectif, hasImage }) {
  const imageInstruction = hasImage
    ? 'Une image a ete fournie. Analyse ses couleurs dominantes et utilise-les comme palette principale du site.'
    : 'Utilise la palette NyXia par defaut : violet #7B5CFF, fond #0a0a0f, accents cyan #00f0ff.';

  return 'Genere un site web complet pour ce client :\n\nPrenom : ' + prenom + '\nDomaine : ' + domaine + '\nOffre : ' + offre + '\nCible : ' + cible + '\nObjectif : ' + objectif + '\n\n' + imageInstruction + '\n\nLe site HTML doit utiliser les effets NyXia (nx-float, nx-breathe, nx-glass, nx-ambient, nx-btn) avec un style Dark UI glassmorphism neon sur fond #0a0a0f. Police Space Grotesk via Google Fonts.\n\nRetourne UNIQUEMENT ce JSON :\n{"accroche":"...","page":"...","post":"...","email":"...","siteHtml":"<!DOCTYPE html>..."}';
}

function json(data, status) {
  status = status || 200;
  return Response.json(data, {
    status: status,
    headers: Object.assign({}, CORS, { 'Content-Type': 'application/json' })
  });
}
