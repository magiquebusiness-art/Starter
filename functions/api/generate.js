// ══════════════════════════════════════════════════════════════════
// NYXIA STARTER — Pages Function — POST /api/generate
// Génère : plan d'action, accroche, post, email + site web complet
// IA : Cloudflare Workers AI (@cf/meta/llama-3.3-70b-instruct)
// Fallback : templates intelligents
// ══════════════════════════════════════════════════════════════════

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// ── PROMPT SYSTÈME POUR L'IA ────────────────────────────────────
const AI_SYSTEM_PROMPT = `Tu es NyXia, une IA experte en stratégie de lancement pour entrepreneurs francophones.
Tu aides les créateurs de produits digitaux, formateurs, consultants et auteurs à démarrer leur activité en ligne.
Tu réponds UNIQUEMENT en JSON valide, sans texte avant ou après, sans balises markdown.
Tu es encourageante, professionnelle et concrète.
Tu rédiges tout en français avec des accents corrects (é, è, ê, à, ç, etc.).`;

const AI_USER_PROMPT_TEMPLATE = `Crée un plan de lancement complet pour cet entrepreneur :

Prénom : {prenom}
Domaine : {domaine}
Offre : {offre}
Clientèle cible : {cible}
Objectif principal : {objectif}

Génère UNIQUEMENT ce JSON (rien d'autre, pas de texte avant/après) :
{
  "accroche": "une phrase d'accroche percutante, personnalisée pour {prenom}. Max 2 phrases. Doit inspirer confiance et curiosité.",
  "post": "un premier post LinkedIn/Instagram complet, 6-10 lignes, prêt à publier. Inclus un hook accrocheur au début, du storytelling au milieu, un CTA à la fin, et 5-8 hashtags pertinents en français.",
  "email": "un email de bienvenue complet pour la liste de contacts de {prenom}. 8-12 lignes. Ton chaleureux, structuré, avec un CTA clair. Inclus une signature et un P.S.",
  "plan": [
    {
      "phase": "Semaine 1-2 : [titre de la phase]",
      "emoji": "[un emoji pertinent]",
      "steps": ["action concrète 1", "action concrète 2", "action concrète 3"]
    }
  ]
}

Règles strictes :
- Le plan doit avoir exactement 4 phases avec 3-4 actions chacune
- Progression : de l'immédiat (Semaine 1-2) à 2-3 mois (Mois 3)
- Chaque action doit commencer par un verbe à l'infinitif
- Tout doit être personnalisé avec le nom, domaine, offre et cible
- Écris en français avec des accents corrects (é, è, ê, à, ç, ù, î, ô, ë, ï, ü)`;

// ── HANDLER PRINCIPAL ──────────────────────────────────────────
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

  const { prenom, domaine, offre, cible, objectif } = body;

  if (!prenom || !domaine || !offre || !cible || !objectif) {
    return json({ success: false, error: 'Champs manquants' }, 400);
  }

  const slug = generateSlug(prenom);
  const userId = crypto.randomUUID();
  const data = { prenom, domaine, offre, cible, objectif };

  // ── Génération du contenu ─────────────────────────────────────
  let content;
  let usedAI = false;

  // Essayer Workers AI d'abord
  if (env.AI) {
    try {
      content = await generateWithAI(env.AI, data);
      usedAI = true;
    } catch (err) {
      console.log('Workers AI failed, using templates:', err.message);
      content = generateWithTemplates(data);
    }
  } else {
    content = generateWithTemplates(data);
  }

  // ── Construction du site HTML ─────────────────────────────────
  const siteHtml = buildSiteHtml({ ...data, ...content });

  // ── Sauvegarde dans KV ────────────────────────────────────────
  if (env.NYXIA_KV) {
    try {
      await env.NYXIA_KV.put('site:' + slug, siteHtml, {
        expirationTtl: 60 * 60 * 24 * 7
      });
    } catch (err) {
      console.log('KV save failed:', err.message);
    }
  }

  return json({
    success: true,
    userId,
    slug,
    usedAI,
    livrables: {
      plan: content.plan,
      accroche: content.accroche,
      post: content.post,
      email: content.email,
      siteUrl: '/s/' + slug
    }
  });
}

// ── GÉNÉRATION AVEC WORKERS AI ──────────────────────────────────
async function generateWithAI(ai, data) {
  const prompt = AI_USER_PROMPT_TEMPLATE
    .replace(/\{prenom\}/g, data.prenom)
    .replace(/\{domaine\}/g, data.domaine)
    .replace(/\{offre\}/g, data.offre)
    .replace(/\{cible\}/g, data.cible)
    .replace(/\{objectif\}/g, data.objectif);

  const result = await ai.run('@cf/meta/llama-3.3-70b-instruct', {
    messages: [
      { role: 'system', content: AI_SYSTEM_PROMPT },
      { role: 'user', content: prompt }
    ],
    max_tokens: 4000,
    temperature: 0.85
  });

  const text = result.response || '';

  // Parser le JSON de la réponse
  const jsonMatch = text.match(/```json\s*([\s\S]*?)```/) ||
                    text.match(/\{[\s\S]*\}/);
  const jsonStr = (jsonMatch && jsonMatch[1]) || (jsonMatch && jsonMatch[0]) || text;

  const parsed = JSON.parse(jsonStr.trim());

  // Valider et compléter
  return {
    accroche: parsed.accroche || '',
    post: parsed.post || '',
    email: parsed.email || '',
    plan: Array.isArray(parsed.plan) && parsed.plan.length >= 3
      ? parsed.plan
      : generatePlanSteps(data)
  };
}

// ── GÉNÉRATION AVEC TEMPLATES (FALLBACK) ───────────────────────
function generateWithTemplates(data) {
  const { prenom, domaine, offre, cible, objectif } = data;
  const cibleLower = cible.toLowerCase();

  return {
    accroche: `${prenom} aide ${cible} a ${offre.toLowerCase()} — sans complexite, avec des resultats concrets.`,
    post: `Je m'appelle ${prenom}, je suis ${domaine.toLowerCase()}.\n\nMa mission est simple : ${offre.toLowerCase()} pour ${cible}.\n\nJe sais que ${cibleLower} en ont assez des fausses promesses et des formations interminables. C'est pour ca que j'ai cree quelque chose de different.\n\n${objectif} — c'est mon objectif numero 1 en ce moment.\n\nSi ca te parle, laisse un commentaire ou envoie-moi un message. On en discute.\n\n#${domaine.replace(/\s+/g, '')} #Entrepreneuriat #Lancement #ProduitDigital #Independance`,
    email: `Bonjour [Prenom],\n\nJe suis ${prenom}, ${domaine.toLowerCase()}.\n\nJ'ai un objectif clair : ${offre.toLowerCase()} pour ${cible}.\n\nTu es sur cette liste parce que, comme moi, tu crois qu'il est possible de construire quelque chose de meaningful sans suivre un chemin traditionnel.\n\nDans les jours qui viennent, je vais partager avec toi :\n\n  1. Mes meilleures strategies pour ${objectif.toLowerCase()}\n  2. Les erreurs a eviter quand on debute dans ${domaine.toLowerCase()}\n  3. Des ressources concretes et actionnables\n\nPour l'instant, dis-moi : quel est ton plus grand defi en ce moment ? Reponds directement a cet email — je lis chaque message.\n\nA tres vite,\n${prenom}\n\nP.S. — Si tu as un ami(e) qui pourrait etre interesse(e), forward cet email. Ca me fait toujours plaisir.`,

    plan: generatePlanSteps(data)
  };
}

// ── PLAN D'ACTION STRUCTURÉ ─────────────────────────────────────
function generatePlanSteps(data) {
  const { prenom, domaine, offre, cible, objectif } = data;
  const obj = objectif.toLowerCase();

  // Plans spécialisés par objectif
  if (obj.includes('revenu')) {
    return [
      {
        phase: 'Semaine 1-2 : Fondations',
        emoji: '\uD83D\uDEA7',
        steps: [
          'Definir ton offre principale et tes tarifs (pas trop bas, pas trop haut)',
          'Creer ta page de vente simple en 1 page avec ton offre, tes temoignages et ton CTA',
          'Configurer un moyen de paiement (Stripe, PayPal) pour recevoir tes premiers paiements',
          'Rendre ta page visible : achete un domaine simple (tonprenom.com) et connecte-le'
        ]
      },
      {
        phase: 'Semaine 3-4 : Visibilite',
        emoji: '\uD83D\uDCF1',
        steps: [
          'Publier 3-4 posts par semaine sur LinkedIn et/ou Instagram avec tes expertises',
          'Offrir un appel decouverte gratuit de 15 min pour convertir tes premiers prospects',
          'Demander a tes premiers clients satisfaits de te laisser un temoignage ecrit ou video',
          'Rejoindre 3-5 groupes Facebook ou communautes ou se trouve ta clientele'
        ]
      },
      {
        phase: 'Mois 2 : Conversion',
        emoji: '\uD83D\uDCB0',
        steps: [
          'Creer un formulaire simple pour capturer les emails des visiteurs de ta page',
          'Envoyer une sequence de 3 emails pour convertir les prospects en clients',
          'Tester differentes versions de ton accroche et de ta page (A/B test simple)',
          'Proposer une offre de lancement avec un tarif special pour tes 10 premiers clients'
        ]
      },
      {
        phase: 'Mois 3 : Scalabilite',
        emoji: '\uD83D\uDE80',
        steps: [
          'Automatiser ton processus de vente (email de bienvenue, relances, suivi)',
          'Creer ton premier produit digital supplementaire (ebook, mini-formation, template)',
          'Collaborer avec d\'autres entrepreneurs pour elargir ton audience',
          'Planifier un webinaire ou un live pour presenter ton offre a plus de monde'
        ]
      }
    ];
  }

  if (obj.includes('connaitre') || obj.includes('notori') || obj.includes('visibil')) {
    return [
      {
        phase: 'Semaine 1-2 : Identite',
        emoji: '\u2B50',
        steps: [
          'Definir ton personal branding : qui tu es, pour qui, quelle est ta difference',
          'Standardiser tes visuels (photo pro, couleurs, bio) sur tous tes reseaux',
          'Ecrire une bio percutante de 3 lignes qui donne envie de t\'ecouter',
          'Choisir 2 reseaux sociaux prioritaires (pas plus) et optimiser tes profils'
        ]
      },
      {
        phase: 'Semaine 3-4 : Contenu',
        emoji: '\u270D\uFE0F',
        steps: [
          'Creer un calendrier editorial de 4 semaines avec 3-4 posts par semaine',
          'Varier les formats : stories, carousel, post texte, video courte',
          'Partager ton histoire et ton parcours de maniere authentique',
          'Utiliser des hashtags strategiques pour etre visible par ta clientele cible'
        ]
      },
      {
        phase: 'Mois 2 : Engagement',
        emoji: '\uD83E\uDD1D',
        steps: [
          'Commenter 10 posts par jour de personnes de ta cible (vrai engagement, pas spam)',
          'Collaborer avec 2-3 comptes dans ton domaine (interviews, posts croises)',
          'Lancer un defi ou un live hebdomadaire pour creer de la routine avec ton audience',
          'Repondre a chaque commentaire et DM pour creer de vraies relations'
        ]
      },
      {
        phase: 'Mois 3 : Autorite',
        emoji: '\uD83C\uDFC6',
        steps: [
          'Ecrire un article de blog ou guide gratuit qui positionne comme expert(e)',
          'Etre invite(e) sur des podcasts ou lives d\'autres createurs',
          'Creer une offre gratuite (guide, template, masterclass) pour faire grandir ta liste',
          'Lancer ton premier produit ou service payant quand ton audience est engagee'
        ]
      }
    ];
  }

  if (obj.includes('liste') || obj.includes('contact') || obj.includes('email')) {
    return [
      {
        phase: 'Semaine 1-2 : Aimant a prospects',
        emoji: '\uD83D\uDCCE',
        steps: [
          'Creer un guide gratuit ou une ressource que ta clientele cible desire (PDF, video, template)',
          'Installer un outil de capture d\'emails sur ta page (MailerLite, ConvertKit)',
          'Creer une page de destination dediee a ton offre gratuite',
          'Partager ton offre gratuite sur tes reseaux sociaux avec un CTA clair'
        ]
      },
      {
        phase: 'Semaine 3-4 : Sequence de bienvenue',
        emoji: '\u2709\uFE0F',
        steps: [
          'Ecrire une sequence de 4 emails automatiques (bienvenue, valeur, temoignage, offre)',
          'Tester ta sequence avec toi-meme pour verifier le parcours',
          'Ajouter un formulaire d\'inscription sur toutes tes pages et reseaux',
          'Envoyer ton premier email "manuel" a ta liste pour tester la deliverabilite'
        ]
      },
      {
        phase: 'Mois 2 : Croissance',
        emoji: '\uD83D\uDCC8',
        steps: [
          'Lancer une campagne de parrainage : offre un bonus pour chaque ami(e) inscrit(e)',
          'Collaborer avec d\'autres entrepreneurs pour faire des echanges de listes',
          'Optimiser tes formulaires (test A/B sur le titre, le bouton, les couleurs)',
          'Creer un quiz ou une evaluation en ligne comme nouvel aimant a prospects'
        ]
      },
      {
        phase: 'Mois 3 : Monetisation',
        emoji: '\uD83D\uDCB5',
        steps: [
          'Segmenter ta liste (actifs, inactifs, acheteurs) pour des envois cibles',
          'Proposer une offre exclusive a ta liste avant de la rendre publique',
          'Automatiser le suivi des achats et relances intelligentes',
          'Viser 500+ inscrits avant de lancer ton premier produit payant'
        ]
      }
    ];
  }

  // Default : lancement de formation / produit digital
  return [
    {
      phase: 'Semaine 1-2 : Structure',
      emoji: '\uD83D\uDCDD',
      steps: [
        'Decouper ton expertise en modules concrets (5-7 modules max pour commencer)',
        'Ecrire le plan detaille de chaque module avec les exercices et resultats attendus',
        'Definir le format : video, texte, audio, ou hybride (video + support ecrit)',
        'Creer ton programme bêta avec un groupe de 5-10 personnes pour tester'
      ]
    },
    {
      phase: 'Semaine 3-4 : Production',
      emoji: '\uD83C\uDFA5',
      steps: [
          'Enregistrer tes premiers modules avec un simple smartphone + bon eclairage',
          'Creer les supports complementaires (PDF, templates, checklists)',
          'Heberger ton contenu sur une plateforme (Teachable, Podia, ou ton propre site)',
          'Tester le parcours complet avec tes beta-testeurs et recueillir leurs retours'
        ]
    },
    {
      phase: 'Mois 2 : Lancement',
      emoji: '\uD83C\uDF88',
      steps: [
        'Creer une page de vente avec le programme, les temoignages beta, et les bonuses',
        'Annoncer ta formation sur tes reseaux pendant 2 semaines avant le lancement',
        'Ouvrir les inscriptions pour une duree limitee (7 jours max) pour creer l\'urgence',
        'Envoyer une sequence de lancement par email a ta liste'
      ]
    },
    {
      phase: 'Mois 3 : Optimisation',
      emoji: '\uD83D\uDE80',
      steps: [
        'Recueillir les retours de tes premiers eleves et ameliorer le contenu',
        'Ajouter des sessions de coaching en groupe ou Q&A pour augmenter la valeur',
        'Creer une version "evergreen" de ta formation accessible toute l\'annee',
        'Planifier la prochaine cohorte ou le prochain produit complementaire'
      ]
    }
  ];
}

// ── CONSTRUCTION DU SITE HTML ────────────────────────────────────
function buildSiteHtml(data) {
  const { prenom, domaine, offre, cible, objectif, accroche, plan } = data;
  const siteTitle = prenom + ' — ' + domaine;
  const firstPhase = plan && plan[0] ? plan[0].steps.join('</li><li>') : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${siteTitle}</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet">
<style>
:root{--bg:#050810;--bg2:#0A0D1A;--p:#7B5CFF;--p2:#5A6CFF;--p3:#4FA3FF;--t:#FFFFFF;--t2:#D6D9F0;--t3:#8891B8;--t4:#3a3f60;--glow:rgba(123,92,255,0.4)}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{font-size:16px;scroll-behavior:smooth}
body{font-family:'Outfit',sans-serif;background:var(--bg);color:var(--t2);min-height:100vh;overflow-x:hidden;-webkit-font-smoothing:antialiased}
canvas#stars{position:fixed;inset:0;z-index:0;pointer-events:none}
.nx-ambient{position:fixed;inset:0;z-index:0;pointer-events:none;background:radial-gradient(ellipse 70% 50% at 15% 20%,rgba(123,92,255,0.10) 0%,transparent 60%),radial-gradient(ellipse 50% 40% at 85% 80%,rgba(79,163,255,0.07) 0%,transparent 55%)}
.wrap{position:relative;z-index:10;max-width:960px;margin:0 auto;padding:80px 24px 60px}
@keyframes nx-fade-up{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
@keyframes nx-float{0%,100%{transform:translateY(0);filter:drop-shadow(0 0 20px rgba(123,92,255,0.4))}50%{transform:translateY(-10px);filter:drop-shadow(0 0 35px rgba(123,92,255,0.65))}}
@keyframes nx-breathe{0%,100%{box-shadow:0 0 20px rgba(123,92,255,0.3),0 0 60px rgba(123,92,255,0.1)}50%{box-shadow:0 0 50px rgba(123,92,255,0.7),0 0 100px rgba(123,92,255,0.25)}}
@keyframes nx-shimmer{0%{background-position:-200% center}100%{background-position:200% center}}
.reveal{opacity:0;transform:translateY(28px);transition:all 0.7s cubic-bezier(0.22,1,0.36,1)}
.reveal.visible{opacity:1;transform:translateY(0)}

/* HERO */
.hero{text-align:center;padding:60px 0 80px}
.hero-badge{display:inline-flex;align-items:center;gap:8px;background:rgba(123,92,255,0.08);border:1px solid rgba(123,92,255,0.2);border-radius:50px;padding:6px 18px;font-family:'Space Grotesk',sans-serif;font-size:11px;font-weight:700;color:var(--p);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:28px}
.hero h1{font-family:'Cormorant Garamond',serif;font-size:clamp(32px,6vw,56px);font-weight:600;line-height:1.2;background:linear-gradient(135deg,#a78bfa 0%,#c4b5fd 35%,#4FA3FF 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:20px}
.hero p{font-size:18px;color:var(--t3);max-width:600px;margin:0 auto 36px;line-height:1.7}
.hero-cta{display:inline-flex;align-items:center;gap:10px;padding:16px 40px;border-radius:50px;border:none;cursor:pointer;font-family:'Outfit',sans-serif;font-size:16px;font-weight:600;color:#fff;background:linear-gradient(135deg,var(--p),var(--p2));box-shadow:0 0 28px rgba(123,92,255,0.45);transition:all 0.25s ease;text-decoration:none}
.hero-cta:hover{transform:translateY(-3px);box-shadow:0 0 50px rgba(123,92,255,0.7)}

/* SECTION */
.section{margin-bottom:72px}
.section-label{font-family:'Space Grotesk',sans-serif;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:var(--p);margin-bottom:12px}
.section h2{font-family:'Cormorant Garamond',serif;font-size:clamp(26px,4vw,38px);font-weight:600;color:var(--t);margin-bottom:16px;line-height:1.25}
.section p{font-size:15px;color:var(--t3);line-height:1.8;max-width:680px}

/* GLASS CARD */
.glass{background:rgba(10,13,26,0.75);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(123,92,255,0.15);border-radius:24px;padding:36px 32px;transition:border-color 0.3s ease;position:relative;overflow:hidden}
.glass::before{content:'';position:absolute;top:0;left:10%;right:10%;height:1px;background:linear-gradient(90deg,transparent,rgba(123,92,255,0.4),rgba(79,163,255,0.2),transparent)}
.glass:hover{border-color:rgba(123,92,255,0.35)}

/* GRID */
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-top:24px}

/* PLAN */
.plan-timeline{display:flex;flex-direction:column;gap:0;margin-top:28px}
.plan-phase{display:flex;gap:20px;padding:20px 0;position:relative}
.plan-phase:not(:last-child){border-bottom:1px solid rgba(123,92,255,0.08)}
.plan-emoji{font-size:28px;width:48px;height:48px;display:flex;align-items:center;justify-content:center;background:rgba(123,92,255,0.08);border:1px solid rgba(123,92,255,0.15);border-radius:16px;flex-shrink:0;animation:nx-breathe 5s ease-in-out infinite}
.plan-content h3{font-family:'Space Grotesk',sans-serif;font-size:15px;font-weight:700;color:var(--t);margin-bottom:8px}
.plan-content ol{padding-left:18px;display:flex;flex-direction:column;gap:6px}
.plan-content li{font-size:13.5px;color:var(--t3);line-height:1.6}

/* CTA SECTION */
.cta{text-align:center;padding:60px 0 40px}
.cta h2{font-family:'Cormorant Garamond',serif;font-size:clamp(24px,4vw,36px);font-weight:600;background:linear-gradient(135deg,#a78bfa,#4FA3FF);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:16px}
.cta p{color:var(--t3);margin-bottom:28px;font-size:15px}

/* FOOTER */
.footer{text-align:center;padding:40px 0;border-top:1px solid rgba(123,92,255,0.08);margin-top:40px}
.footer p{font-size:12px;color:var(--t4)}
.footer a{color:var(--p);text-decoration:none}

/* RESPONSIVE */
@media(max-width:600px){.wrap{padding:60px 16px 40px}.glass{padding:24px 18px}.hero{padding:40px 0 60px}.plan-phase{flex-direction:column;gap:12px}}
</style>
</head>
<body>
<canvas id="stars"></canvas>
<div class="nx-ambient"></div>
<div class="wrap">

  <!-- HERO -->
  <div class="hero reveal">
    <div class="hero-badge">Propulse par NyXia IA</div>
    <h1>${offre} pour ${cible}</h1>
    <p>${accroche}</p>
    <a class="hero-cta" href="#plan">Decouvrir mon plan de lancement</a>
  </div>

  <!-- ABOUT -->
  <div class="section reveal">
    <div class="glass">
      <div class="section-label">Qui suis-je</div>
      <h2>Bonjour, je suis ${prenom}</h2>
      <p>${domaine} passionne(e) par l'aide aux ${cible.toLowerCase()}. Mon objectif est clair : ${objectif.toLowerCase()}. Je crois que chacun merite les outils et l'accompagnement pour reussir en ligne, sans complication.</p>
    </div>
  </div>

  <!-- PLAN -->
  <div class="section reveal" id="plan">
    <div class="section-label">Plan d'action</div>
    <h2>Ton plan de lancement en 4 phases</h2>
    <p>Voici la feuille de route que NyXia a construite pour toi. Chaque phase contient des etapes concretes et actionnables.</p>
    <div class="plan-timeline">
      ${plan.map(function(ph) {
        return '<div class="plan-phase"><div class="plan-emoji">' + ph.emoji + '</div><div class="plan-content"><h3>' + ph.phase + '</h3><ol>' + ph.steps.map(function(s) { return '<li>' + s + '</li>'; }).join('') + '</ol></div></div>';
      }).join('')}
    </div>
  </div>

  <!-- CTA -->
  <div class="cta reveal">
    <h2>Pret(e) a passer a l'action ?</h2>
    <p>Contacte ${prenom} pour demarrer ton projet en ligne</p>
    <a class="hero-cta" href="mailto:contact@${prenom.toLowerCase().replace(/\s/g, '')}.com">Me contacter</a>
  </div>

  <!-- FOOTER -->
  <div class="footer">
    <p>Site genere par <a href="https://nyxia-aide.travail-pour-toi.com">NyXia IA</a> pour ${prenom}</p>
  </div>
</div>

<script>
(function(){
  var c=document.getElementById('stars');if(!c)return;var ctx=c.getContext('2d'),W,H,stars=[];
  function resize(){W=c.width=window.innerWidth;H=c.height=window.innerHeight}
  function init(){stars=[];for(var i=0;i<300;i++){stars.push({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1+0.2,a:Math.random()*0.4+0.08,s:Math.random()*0.005+0.002,p:Math.random()*Math.PI*2})}}
  function draw(t){ctx.clearRect(0,0,W,H);stars.forEach(function(s){s.a=0.08+0.4*(0.5+0.5*Math.sin(t*0.001*s.s*300+s.p));ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,'+s.a+')';ctx.fill()});requestAnimationFrame(draw)}
  window.addEventListener('resize',function(){resize();init()});resize();init();requestAnimationFrame(draw);

  // Scroll reveal
  var els=document.querySelectorAll('.reveal');
  var obs=new IntersectionObserver(function(entries){entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}})},{threshold:0.15});
  els.forEach(function(el){obs.observe(el)});
})();
</script>
</body>
</html>`;
}

// ── HELPERS ─────────────────────────────────────────────────────
function generateSlug(name) {
  return name.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function json(data, status) {
  status = status || 200;
  return new Response(JSON.stringify(data), {
    status: status,
    headers: Object.assign({}, CORS, { 'Content-Type': 'application/json' })
  });
}
