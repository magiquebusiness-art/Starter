// ═══════════════════════════════════════════════════════════════
// generation.js — Animation + Appel API (generation.html)
// Gère : animation séquentielle des étapes, appel /api/generate,
//         redirection vers resultat.html en cas de succès
// ═══════════════════════════════════════════════════════════════

;(function () {
  'use strict'

  var STEPS = ['step-site', 'step-accroche', 'step-post', 'step-email', 'step-visuel']
  var animResolve = null

  // ── Récupérer les données du questionnaire ──
  function getData() {
    try {
      var raw = sessionStorage.getItem('nyxia_starter')
      return raw ? JSON.parse(raw) : null
    } catch (e) {
      return null
    }
  }

  // ── Animation séquentielle des étapes ──
  function animateSteps(stepIndex) {
    if (stepIndex > 0 && stepIndex <= STEPS.length) {
      var prev = document.getElementById(STEPS[stepIndex - 1])
      if (prev) {
        prev.classList.remove('active')
        prev.classList.add('done')
        prev.querySelector('.gen-step-status').textContent = '✓'
      }
    }

    if (stepIndex >= STEPS.length) {
      if (animResolve) animResolve()
      return
    }

    var el = document.getElementById(STEPS[stepIndex])
    if (el) {
      el.classList.add('active')
      el.querySelector('.gen-step-status').innerHTML = '<span class="gen-spinner"></span>'
    }

    setTimeout(function () {
      animateSteps(stepIndex + 1)
    }, 1200 + Math.random() * 600)
  }

  function waitForAnimation() {
    return new Promise(function (resolve) {
      animResolve = resolve
      setTimeout(resolve, 8000) // Timeout max 8 secondes
    })
  }

  // ── Afficher erreur ──
  function showError(msg) {
    document.getElementById('genLoading').style.display = 'none'
    var errorDiv = document.getElementById('genError')
    document.getElementById('genErrorMsg').textContent = msg
    errorDiv.classList.add('visible')
  }

  // ── Lancement principal ──
  async function startGeneration() {
    var data = getData()

    if (!data || !data.prenom || !data.offre) {
      showError('Données manquantes. Recommence le questionnaire.')
      return
    }

    // Lancer l'animation ET l'appel API en parallèle
    animateSteps(0)

    try {
      var response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prenom: data.prenom,
          domaine: data.domaine,
          offre: data.offre,
          cible: data.cible,
          objectif: data.objectif
        })
      })

      var result = await response.json()

      if (result.success) {
        // Attendre que l'animation soit finie
        await waitForAnimation()

        // Sauvegarder les livrables et rediriger
        data.livrables = result.livrables
        sessionStorage.setItem('nyxia_starter', JSON.stringify(data))
        window.location.href = 'resultat.html'
      } else {
        await waitForAnimation()
        showError('Erreur : ' + (result.error || 'réponse invalide'))
      }
    } catch (err) {
      await waitForAnimation()
      showError('Erreur de connexion — vérifie ta connexion internet.')
    }
  }

  // Démarrer automatiquement
  startGeneration()
})()
