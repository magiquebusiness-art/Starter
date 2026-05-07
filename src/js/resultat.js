// ═══════════════════════════════════════════════════════════════
// resultat.js — Affichage des résultats (resultat.html)
// Gère : lecture des livrables depuis sessionStorage,
//         affichage du plan, accroche, post, email + boutons
// ═══════════════════════════════════════════════════════════════

;(function () {
  'use strict'

  // ── Récupérer les données ──
  function getData() {
    try {
      var raw = sessionStorage.getItem('nyxia_starter')
      return raw ? JSON.parse(raw) : null
    } catch (e) {
      return null
    }
  }

  // ── Sécuriser le HTML ──
  function escapeHtml(text) {
    var div = document.createElement('div')
    div.textContent = text
    return div.innerHTML
  }

  // ── Créer une carte livrable ──
  function createCard(icon, tag, contentHtml, idx) {
    var div = document.createElement('div')
    div.className = 'livrable-card'
    div.style.animationDelay = (idx * 0.12) + 's'
    div.innerHTML =
      '<div class="livrable-head">' +
        '<span>' + icon + '</span>' +
        '<span class="livrable-tag">' + tag + '</span>' +
      '</div>' +
      contentHtml
    return div
  }

  // ── Copier dans le presse-papiers ──
  function copier(btn, texte) {
    navigator.clipboard.writeText(texte).then(function () {
      btn.textContent = '✓ Copié !'
      btn.classList.add('copied')
      setTimeout(function () {
        btn.textContent = 'Copier'
        btn.classList.remove('copied')
      }, 2000)
    }).catch(function () {
      // Fallback pour navigateurs plus anciens
      var textarea = document.createElement('textarea')
      textarea.value = texte
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try { document.execCommand('copy') } catch (e) {}
      document.body.removeChild(textarea)
      btn.textContent = '✓ Copié !'
      btn.classList.add('copied')
      setTimeout(function () {
        btn.textContent = 'Copier'
        btn.classList.remove('copied')
      }, 2000)
    })
  }

  // ── Affichage principal ──
  function renderResults() {
    var data = getData()
    var container = document.getElementById('resContent')
    var errorDiv = document.getElementById('resError')

    if (!data || !data.livrables) {
      container.style.display = 'none'
      errorDiv.classList.add('visible')
      return
    }

    var livrables = data.livrables
    var prenom = data.prenom || 'toi'

    // Construire le HTML
    var html = ''

    // Titre
    html += '<h2 class="res-title">' + escapeHtml(prenom) + ', ton univers est prêt.</h2>'
    html += '<p class="res-sub">Ce n\'est pas une démo. C\'est vraiment à toi.</p>'

    // Container des livrables
    html += '<div id="livrablesContainer"></div>'

    // Boutons d'action
    html += '<div class="res-actions">'
    html += '  <a class="nx-btn-primary" id="btnVoirSite" href="#" target="_blank" style="text-align:center;text-decoration:none;">🌐 &nbsp;Voir mon site</a>'
    html += '  <a class="nx-btn" id="btnRestart" href="index.html" style="text-align:center;text-decoration:none;">✦ &nbsp;Recommencer</a>'
    html += '</div>'
    html += '<p class="res-note">✦ &nbsp;Copie chaque contenu et utilise-le immédiatement</p>'

    container.innerHTML = html
    var livContainer = document.getElementById('livrablesContainer')
    var cardIndex = 0

    // 1. Plan d'action
    if (livrables.plan && livrables.plan.length > 0) {
      var planHtml = ''
      livrables.plan.forEach(function (phase) {
        var stepsHtml = phase.steps.map(function (s) {
          return '<li>' + escapeHtml(s) + '</li>'
        }).join('')
        planHtml +=
          '<div class="plan-phase-result">' +
            '<div class="plan-phase-emoji">' + escapeHtml(phase.emoji || '✦') + '</div>' +
            '<div class="plan-phase-content">' +
              '<div class="plan-phase-title">' + escapeHtml(phase.phase) + '</div>' +
              '<ol class="plan-phase-steps">' + stepsHtml + '</ol>' +
            '</div>' +
          '</div>'
      })
      livContainer.appendChild(createCard('🗺️', 'Plan d\'action', planHtml, cardIndex++))
    }

    // 2. Accroche
    if (livrables.accroche) {
      var accrocheCard = createCard('✍️', 'Accroche marketing',
        '<p class="livrable-text">' + escapeHtml(livrables.accroche) + '</p>' +
        '<button class="copy-btn" data-copy="accroche">Copier</button>',
        cardIndex++)
      livContainer.appendChild(accrocheCard)
    }

    // 3. Post réseaux sociaux
    if (livrables.post) {
      var postLines = livrables.post.split('\n').map(function (line) {
        return line.trim() ? '<p class="livrable-text">' + escapeHtml(line) + '</p>' : ''
      }).join('')
      var postCard = createCard('📱', 'Post LinkedIn / Instagram',
        postLines +
        '<button class="copy-btn" data-copy="post">Copier</button>',
        cardIndex++)
      livContainer.appendChild(postCard)
    }

    // 4. Email de bienvenue
    if (livrables.email) {
      var emailLines = livrables.email.split('\n').map(function (line) {
        return line.trim() ? '<p class="livrable-text">' + escapeHtml(line) + '</p>' : '<br>'
      }).join('')
      var emailCard = createCard('📧', 'Email de bienvenue',
        emailLines +
        '<button class="copy-btn" data-copy="email">Copier</button>',
        cardIndex++)
      livContainer.appendChild(emailCard)
    }

    // Configurer le lien "Voir mon site"
    var btnSite = document.getElementById('btnVoirSite')
    if (livrables.siteUrl) {
      btnSite.href = livrables.siteUrl
    } else {
      btnSite.style.opacity = '0.4'
      btnSite.style.pointerEvents = 'none'
    }

    // Boutons copier
    livContainer.addEventListener('click', function (e) {
      var btn = e.target.closest('.copy-btn')
      if (!btn) return
      var type = btn.getAttribute('data-copy')
      var text = ''
      if (type === 'accroche') text = livrables.accroche || ''
      if (type === 'post') text = livrables.post || ''
      if (type === 'email') text = livrables.email || ''
      copier(btn, text)
    })
  }

  // Démarrer
  renderResults()
})()
