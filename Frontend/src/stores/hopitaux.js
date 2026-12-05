import { ref } from 'vue'
import { defineStore } from 'pinia'
import { adressePourEnvoi, lireCoordonnee } from '../utils/adresseHopital.js'

const configuredApi = import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE
const defaultApi = import.meta.env.DEV ? 'http://localhost:3000' : '/api'
const API_URL = (configuredApi || defaultApi).replace(/\/+$/, '')
const MESSAGE_RECONNEXION = 'Votre session a expiré. Reconnectez-vous pour ajouter un hôpital.'

function getErrorMessage(cause) {
  return cause instanceof TypeError
    ? 'Serveur injoignable. Vérifiez votre connexion.'
    : cause.message
}

async function lireReponse(reponse, messageEchec) {
  const resultat = await reponse.json().catch(() => null)

  if (!reponse.ok) {
    const erreur = new Error(resultat?.message || resultat?.erreur || `${messageEchec} (HTTP ${reponse.status}).`)
    erreur.status = reponse.status
    throw erreur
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
  const reconnexionRequise = ref(false)
  const localisation = ref(null)
  const localisationEnCours = ref(false)
  const erreurLocalisation = ref('')
  let demandeEmplacements = 0
  let demandeLocalisation = 0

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

  function envoyerEnAdmin(chemin, token, corps) {
    return fetch(`${API_URL}${chemin}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(corps),
    })
  }

  async function ajouterHopital(formulaire) {
    if (envoiEnCours.value) return null

    erreurAjout.value = ''
    reconnexionRequise.value = false
    const token = localStorage.getItem('token')
    if (!token) {
      demanderReconnexion()
      return null
    }

    envoiEnCours.value = true
    try {
      const reponse = await envoyerEnAdmin('/hopitaux', token, {
        acronyme: formulaire.acronyme.trim(),
        nom: formulaire.nom.trim(),
        ...adressePourEnvoi(formulaire),
        latitude: lireCoordonnee(formulaire.latitude),
        longitude: lireCoordonnee(formulaire.longitude),
      })
      const resultat = await lireReponse(reponse, 'Échec de l’ajout de l’hôpital')
      const hopital = resultat?.data?.hopital

      if (reponse.status !== 201 || hopital?.id == null) {
        throw new Error('Création non confirmée. Actualisez la liste des hôpitaux.')
      }
      hopitaux.value = [...hopitaux.value, hopital]
      return hopital
    } catch (cause) {
      if (cause.status === 401) demanderReconnexion()
      else erreurAjout.value = getErrorMessage(cause)
      return null
    } finally {
      envoiEnCours.value = false
    }
  }

  function demanderReconnexion() {
    erreurAjout.value = MESSAGE_RECONNEXION
    reconnexionRequise.value = true
  }

  async function localiserAdresse(formulaire) {
    const demande = ++demandeLocalisation
    localisation.value = null
    erreurLocalisation.value = ''
    const token = localStorage.getItem('token')
    if (!token) {
      demanderReconnexion()
      return
    }

    localisationEnCours.value = true
    try {
      const resultat = await lireReponse(
        await envoyerEnAdmin('/hopitaux/geocodage', token, adressePourEnvoi(formulaire)),
        'Impossible de localiser l’adresse',
      )
      if (!Number.isFinite(resultat?.data?.localisation?.latitude)) {
        throw new Error('Réponse inattendue du serveur pour la localisation.')
      }
      if (demande === demandeLocalisation) localisation.value = resultat.data.localisation
    } catch (cause) {
      if (demande !== demandeLocalisation) return
      if (cause.status === 401) demanderReconnexion()
      else erreurLocalisation.value = getErrorMessage(cause)
    } finally {
      if (demande === demandeLocalisation) localisationEnCours.value = false
    }
  }

  function effacerLocalisation() {
    demandeLocalisation++
    localisation.value = null
    localisationEnCours.value = false
    erreurLocalisation.value = ''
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
    reconnexionRequise.value = false
    effacerLocalisation()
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
    reconnexionRequise,
    localisation,
    localisationEnCours,
    erreurLocalisation,
    fetchHopitaux,
    ajouterHopital,
    localiserAdresse,
    effacerLocalisation,
    selectionnerHopital,
    reinitialiser,
  }
})
