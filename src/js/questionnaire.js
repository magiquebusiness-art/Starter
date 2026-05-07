// ═══════════════════════════════════════════════════════════════
// questionnaire.js — Logique du formulaire (questionnaire.html)
// Gère : validation, sélection objectif, sauvegarde + envoi API
// ═══════════════════════════════════════════════════════════════

;(function () {
  'use strict'

  var selectedObjectif = ''

  // ── Éléments du DOM ──
  var btnQ1Next = document.getElementById('btnQ1Next')
  var btnGenerate = document.getElementById('btnGenerate')
  var objectifGrid = document.getElementById('objectifGrid')

  // ── Toast ──
  function showToast(msg) {
    var old = document.querySelector('.nx-toast')
    if (old) old.remove()
    var t = document.createElement('div')
    t.className = 'nx-toast'
    t.textContent = msg
    document.body.appendChild(t)
    setTimeout(function () { t.remove() }, 3000)
  }

  // ── Navigation entre écrans ──
  function showScreen(id) {
    document.querySelectorAll('.q-screen').forEach(function (s) {
      s.classList.remove('active')
    })
    document.getElementById(id).classList.add('active')
  }

  function updateProgress(activeIndex) {
    var dots = document.querySelectorAll('#qProgress .q-progress-dot')
    dots.forEach(function (dot, i) {
      dot.classList.remove('active', 'done')
      if (i < activeIndex) dot.classList.add('done')
      if (i === activeIndex) dot.classList.add('active')
    })
  }

  // ── Validation Étape 1 (Questions 1 & 2) ──
  btnQ1Next.addEventListener('click', function () {
    var prenom = document.getElementById('inputPrenom').value.trim()
    var domaine = document.getElementById('inputDomaine').value.trim()
    var offre = document.getElementById('inputOffre').value.trim()

    if (!prenom || !domaine || !offre) {
      showToast('Remplis tous les champs pour continuer ✦')
      return
    }

    // Sauvegarder dans sessionStorage pour passer à la page suivante
    var data = getData()
    data.prenom = prenom
    data.domaine = domaine
    data.offre = offre
    saveData(data)

    showScreen('qScreen2')
    updateProgress(1)
  })

  // ── Sélection objectif (Question 4) ──
  objectifGrid.addEventListener('click', function (e) {
    var opt = e.target.closest('.objectif-opt')
    if (!opt) return

    document.querySelectorAll('.objectif-opt').forEach(function (o) {
      o.classList.remove('selected')
    })
    opt.classList.add('selected')

    selectedObjectif = opt.getAttribute('data-val')
    btnGenerate.disabled = false
  })

  // ── Validation Étape 2 (Questions 3 & 4) + envoi vers génération ──
  btnGenerate.addEventListener('click', function () {
    var cible = document.getElementById('inputCible').value.trim()

    if (!cible) {
      showToast('Décris ta clientèle pour continuer ✦')
      return
    }
    if (!selectedObjectif) {
      showToast('Choisis un objectif ✦')
      return
    }

    var data = getData()
    data.cible = cible
    data.objectif = selectedObjectif
    saveData(data)

    // Rediriger vers la page de génération
    window.location.href = 'generation.html'
  })

  // ── SessionStorage helpers ──
  function getData() {
    try {
      var raw = sessionStorage.getItem('nyxia_starter')
      return raw ? JSON.parse(raw) : {}
    } catch (e) {
      return {}
    }
  }

  function saveData(data) {
    sessionStorage.setItem('nyxia_starter', JSON.stringify(data))
  }

  // ── Pré-remplir si on revient en arrière ──
  function restoreData() {
    var data = getData()
    if (data.prenom) document.getElementById('inputPrenom').value = data.prenom
    if (data.domaine) document.getElementById('inputDomaine').value = data.domaine
    if (data.offre) document.getElementById('inputOffre').value = data.offre
    if (data.cible) document.getElementById('inputCible').value = data.cible
    if (data.objectif) {
      selectedObjectif = data.objectif
      btnGenerate.disabled = false
      document.querySelectorAll('.objectif-opt').forEach(function (opt) {
        if (opt.getAttribute('data-val') === data.objectif) {
          opt.classList.add('selected')
        }
      })
    }
  }

  restoreData()
})()
