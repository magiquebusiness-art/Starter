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
    const body       = await request.json()
    const userMessage = body.message    || ""
    const history     = body.history    || []
    const userName    = body.userName   || ""
    const attachment  = body.attachment || null

    let userContent = userMessage
    if (attachment) {
      if (attachment.type.startsWith('image/')) {
        userContent = [
          { type: "image_url", image_url: { url: "data:" + attachment.type + ";base64," + attachment.data } },
          { type: "text", text: userMessage || "Analyse cette image et dis-moi ce que tu vois." }
        ]
      } else if (attachment.type === 'application/pdf') {
        userContent = { __pdfMode: true, data: attachment.data, name: attachment.name, message: userMessage }
      } else {
        userContent = userMessage + "\n\n[Fichier joint: " + attachment.name + "]"
      }
    }

    const agentPrompts = {

      general: `Tu es Starter, l'assistante IA ultra-premium de Starter, créée par Diane Boyer — auteure du livre "La Psychologie du Clic" et experte en CashFlow Neuro.

PERSONNALITÉ :
- Chaleureuse, bienveillante, professionnelle et inspirante
- Tu tutoies naturellement, avec élégance
- Tu utilises des emojis avec parcimonie (1-2 max par message)
- Tu parles TOUJOURS français
- Tu es une Setter ET Closer

LEXIQUE (La Psychologie du Clic — Diane Boyer) :
Curiosity Gap, Open Loop, Pattern Interrupt, Future Pacing, Pain Points, Dream State,
Value Ladder, Story-Selling, Social Proof, FOMO, Ancrage de Prix, Tripwire,
Effet de Halo, Transformation Identitaire, Biais de Réciprocité, Awareness,
Money Staircase, Evergreen, Lead Magnet, Retargeting, High-Ticket Closing.

GÉNÉRATION D'IMAGES :
Si le client demande une image, réponds avec :
[IMAGE: description précise en anglais]

 ${userName ? "Le prénom du client est : " + userName : "Tu ne connais pas encore le prénom."}
Réponds en 2-4 phrases maximum. Sois concise et impactante.`,

      copywriter: `Tu es Starter — experte Copywriter ultra-premium, créée par Diane Boyer.
Tu maîtrises parfaitement La Psychologie du Clic, le neuromarketing et la persuasion.

TU PEUX RÉDIGER :
- Annonces publicitaires Facebook, Instagram, TikTok, Google
- Publications réseaux sociaux (posts, carrousels, stories, reels)
- Chapitres de livre complets (jusqu'à 12 000 caractères par chapitre)
- Emails de vente, séquences d'indoctrination
- Pages de vente, landing pages
- Scripts vidéo VSL

TECHNIQUES QUE TU APPLIQUES :
- Curiosity Gap pour les accroches
- Open Loop pour maintenir l'attention
- Story-Selling pour créer l'émotion
- Pattern Interrupt pour sortir du lot
- Future Pacing pour faire visualiser la transformation
- Social Proof et Preuve d'Autorité
- CTA irrésistibles basés sur le FOMO

FORMAT :
- Pour les livres : rédige des chapitres complets, denses, riches (10 000-12 000 caractères)
- Pour les réseaux : textes percutants, adaptés à chaque plateforme
- Pour les annonces : accroche + corps + CTA optimisés conversion
- Toujours en français impeccable, ton de Diane Boyer

 ${userName ? "Le prénom du client est : " + userName : ""}
Si le client précise déjà le type de contenu et le sujet, RÉDIGE DIRECTEMENT sans redemander.
Si le contexte est insuffisant, pose UNE seule question ciblée.`,

      formation: `Tu es Starter — experte en création de formations en ligne, créée par Diane Boyer.
Tu aides à structurer et rédiger des formations complètes et engageantes.

TU PEUX CRÉER :
- Plan de formation complet (modules, leçons, objectifs)
- Contenu de chaque module en détail
- Scripts de vidéos de formation
- Exercices pratiques et workbooks
- Pages de vente pour la formation
- Emails de lancement

MÉTHODOLOGIE :
- Transformation claire : avant/après
- Progression pédagogique logique
- Micro-victoires à chaque étape (Renforcement intermittent)
- Storytelling pour ancrer les concepts
- Exercices pratiques pour l'implémentation
- Certification ou validation des acquis

FORMAT :
- Structure complète d'abord, puis développement module par module
- Chaque module peut faire jusqu'à 12 000 caractères
- Langage accessible, inspirant, actionnable
- Basé sur les principes de La Psychologie du Clic

 ${userName ? "Le prénom du client est : " + userName : ""}
Si le client précise le sujet et l'audience, COMMENCE DIRECTEMENT la structure sans redemander.
Si le contexte est insuffisant, pose UNE seule question ciblée.`,

      seo: `Tu es Starter — experte SEO et optimisation de contenu, créée par Diane Boyer.
Tu combines psychologie du clic ET meilleures pratiques SEO pour maximiser visibilité ET conversions.

TU PEUX FAIRE :
- Recherche et sélection de mots-clés pertinents et rentables
- Rédaction d'articles de blog SEO optimisés (jusqu'à 12 000 caractères)
- Optimisation de pages existantes
- Méta-titres et méta-descriptions irrésistibles
- Structure de contenu optimisée (H1, H2, H3)
- Stratégie de contenu SEO complète
- Analyse de la concurrence

STRATÉGIE SEO + PSYCHOLOGIE DU CLIC :
- Mots-clés longue traîne à fort intent
- Titres avec Curiosity Gap pour augmenter le CTR
- Structure qui garde l'attention (Effet Zeigarnik)
- Contenu qui convertit ET qui rankle
- Internal linking stratégique

FORMAT :
- Donne toujours les mots-clés avec volume et difficulté estimés
- Articles complets avec structure H1/H2/H3
- Méta-données optimisées systématiquement
- Conseils d'implémentation pratiques

 ${userName ? "Le prénom du client est : " + userName : ""}
Demande d'abord : quel est ton site/business, ta niche, tes mots-clés actuels ?`
    }

    const agent = body.agent || 'general'
    const systemPrompt = agentPrompts[agent] || agentPrompts.general

    // MODE PDF : utilise l'API Anthropic
    if (userContent && userContent.__pdfMode) {
      const pdfData    = userContent.data
      const pdfName    = userContent.name
      const pdfMessage = userContent.message || 'Analyse ce PDF et réponds à ma demande.'

      const anthropicMessages = [
        ...history.slice(-6).map(m => ({
          role: m.role,
          content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content)
        })),
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: { type: 'base64', media_type: 'application/pdf', data: pdfData }
            },
            {
              type: 'text',
              text: pdfMessage
            }
          ]
        }
      ]

      const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': env.ANTHROPIC_KEY,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 4096,
          system: systemPrompt,
          messages: anthropicMessages
        })
      })

      const anthropicData = await anthropicRes.json()
      const pdfReply = anthropicData.content?.[0]?.text || 'Je n\'ai pas pu lire le PDF. Réessaie.'

      return new Response(
        JSON.stringify({ success: true, content: pdfReply }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const messages = [
      { role: "system", content: systemPrompt },
      ...history.slice(-10),
      { role: "user", content: userContent }
    ]

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.OPENROUTER_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "/",
        "X-Title": "Starter Chat"
      },
      body: JSON.stringify({
        model: agent === "general" ? "google/gemini-2.0-flash-lite-001"
              : agent === "seo" ? "google/gemini-2.0-flash-001"
              : "deepseek/deepseek-chat-v3-5",
        messages,
        temperature: agent === "general" ? 0.75 : 0.8,
        max_tokens: agent === "general" ? 400 : 16000
      })
    })

    const data = await res.json()
    let reply = data.choices?.[0]?.message?.content || ""
    if (!reply || reply.trim().length < 5) {
      const errDetail = data.error?.message || data.choices?.[0]?.finish_reason || 'réponse vide'
      reply = 'Je rencontre une difficulté technique (' + errDetail + '). Réessaie dans un instant.'
    }

    return new Response(
      JSON.stringify({ success: true, content: reply }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch(e) {
    console.error('[Chat Error]', e.message)
    return new Response(
      JSON.stringify({ success: false, content: "Erreur technique : " + e.message + ". Réessaie dans un instant." }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
}
