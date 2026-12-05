import { ref } from 'vue'
import { defineStore } from 'pinia'

const configuredApi = import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE
const defaultApi = import.meta.env.DEV ? 'http://localhost:3000' : '/api'
const API_URL = (configuredApi || defaultApi).replace(/\/+$/, '')

function getErrorMessage(cause) {
  return cause instanceof TypeError
    ? 'Serveur injoignable. Vérifie ta connexion.'
    : cause.message
}

async function lireReponse(reponse, messageEchec) {
  const resultat = await reponse.json().catch(() => null)

  if (!reponse.ok) {
    throw new Error(resultat?.message || resultat?.erreur || `${messageEchec} (HTTP ${reponse.status}).`)
  }
  return resultat
}

export const useHopitauxStore = defineStore('hopitaux', () => {
  const hopitaux = ref([])
  const chargement = ref(false)
  const erreur = ref('')
  const hopitalSelectionne = ref(null)
  const emplacements = ref([])
  const chargementEmplacements = ref(false)
  const erreurEmplacements = ref('')
  const envoiEnCours = ref(false)
  const erreurAjout = ref('')
  let demandeEmplacements = 0

  async function fetchHopitaux() {
    chargement.value = true
    erreur.value = ''

    try {
      const resultat = await lireReponse(
        await fetch(`${API_URL}/hopitaux`),
        'Impossible de charger les hôpitaux',
      )
      if (!Array.isArray(resultat?.data?.hopitaux)) {
        throw new Error('Réponse inattendue du serveur pour la liste des hôpitaux.')
      }
      hopitaux.value = resultat.data.hopitaux
    } catch (cause) {
      erreur.value = getErrorMessage(cause)
    } finally {
      chargement.value = false
    }
  }

  async function ajouterHopital({ acronyme, nom }) {
    if (envoiEnCours.value) return null

    erreurAjout.value = ''
    const token = localStorage.getItem('token')
    if (!token) {
      erreurAjout.value = 'Reconnecte-toi pour ajouter un hôpital.'
      return null
    }

    envoiEnCours.value = true
    try {
      const reponse = await fetch(`${API_URL}/hopitaux`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ acronyme: acronyme.trim(), nom: nom.trim() }),
      })
      const resultat = await lireReponse(reponse, 'Échec de l’ajout de l’hôpital')
      const hopital = resultat?.data?.hopital

      if (reponse.status !== 201 || hopital?.id == null) {
        throw new Error('Création non confirmée. Actualise la liste des hôpitaux.')
      }
      hopitaux.value = [...hopitaux.value, hopital]
      return hopital
    } catch (cause) {
      erreurAjout.value = getErrorMessage(cause)
      return null
    } finally {
      envoiEnCours.value = false
    }
  }

  async function selectionnerHopital(hopital) {
    const demande = ++demandeEmplacements
    hopitalSelectionne.value = hopital
    emplacements.value = []
    erreurEmplacements.value = ''
    chargementEmplacements.value = true

    try {
      const resultat = await lireReponse(
        await fetch(`${API_URL}/hopitaux/${encodeURIComponent(hopital.id)}/emplacements`),
        'Impossible de charger les emplacements',
      )
      if (!Array.isArray(resultat?.data?.emplacements)) {
        throw new Error('Réponse inattendue du serveur pour les emplacements.')
      }
      if (demande === demandeEmplacements) emplacements.value = resultat.data.emplacements
    } catch (cause) {
      if (demande === demandeEmplacements) erreurEmplacements.value = getErrorMessage(cause)
    } finally {
      if (demande === demandeEmplacements) chargementEmplacements.value = false
    }
  }

  function reinitialiser() {
    demandeEmplacements++
    hopitalSelectionne.value = null
    emplacements.value = []
    chargementEmplacements.value = false
    erreurEmplacements.value = ''
    erreurAjout.value = ''
  }

  return {
    hopitaux,
    chargement,
    erreur,
    hopitalSelectionne,
    emplacements,
    chargementEmplacements,
    erreurEmplacements,
    envoiEnCours,
    erreurAjout,
    fetchHopitaux,
    ajouterHopital,
    selectionnerHopital,
    reinitialiser,
  }
})
