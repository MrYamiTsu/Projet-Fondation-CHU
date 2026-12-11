import { ref } from 'vue'
import { defineStore } from 'pinia'
import { adressePourEnvoi, lireCoordonnee } from '../utils/adresseHopital.js'

const configuredApi = import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE
const defaultApi = import.meta.env.DEV ? 'http://localhost:3000' : '/api'
const API_URL = (configuredApi || defaultApi).replace(/\/+$/, '')
const MESSAGE_SESSION_EXPIREE = 'Votre session a expiré. Reconnectez-vous puis réessayez.'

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

const CHAMPS_APPARENCE = ['icone', 'nom_court', 'specialite', 'quartier']

function apparencePourEnvoi(formulaire) {
  return Object.fromEntries(CHAMPS_APPARENCE.map((champ) => [champ, String(formulaire[champ] ?? '').trim() || null]))
}

function corpsHopital(formulaire) {
  return {
    acronyme: formulaire.acronyme.trim(),
    nom: formulaire.nom.trim(),
    ...adressePourEnvoi(formulaire),
    latitude: lireCoordonnee(formulaire.latitude),
    longitude: lireCoordonnee(formulaire.longitude),
    ...apparencePourEnvoi(formulaire),
  }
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
  const erreurEnvoi = ref('')
  const reconnexionRequise = ref(false)
  let demandeEmplacements = 0

  function lireEnAdmin(chemin) {
    return fetch(`${API_URL}${chemin}?tous=true`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
  }

  async function fetchHopitaux(tous = false) {
    chargement.value = true
    erreur.value = ''

    try {
      const resultat = await lireReponse(
        await (tous ? lireEnAdmin('/hopitaux') : fetch(`${API_URL}/hopitaux`)),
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

  function envoyerEnAdmin(chemin, token, { method = 'POST', corps } = {}) {
    const enJson = corps !== undefined && !(corps instanceof FormData)
    return fetch(`${API_URL}${chemin}`, {
      method,
      headers: {
        ...(enJson && { 'Content-Type': 'application/json' }),
        Authorization: `Bearer ${token}`,
      },
      body: enJson ? JSON.stringify(corps) : corps,
    })
  }

  function remplacerHopital(hopital) {
    hopitaux.value = hopitaux.value.map((h) => (h.id === hopital.id ? hopital : h))
    if (hopitalSelectionne.value?.id === hopital.id) hopitalSelectionne.value = hopital
  }

  async function requetePhoto(id, options, messageEchec) {
    try {
      const token = localStorage.getItem('token')
      if (!token) throw Object.assign(new Error(MESSAGE_SESSION_EXPIREE), { status: 401 })

      const reponse = await envoyerEnAdmin(`/hopitaux/${encodeURIComponent(id)}/image`, token, options)
      const hopital = (await lireReponse(reponse, messageEchec))?.data?.hopital
      if (hopital?.id == null) throw new Error('Réponse inattendue du serveur pour la photo.')

      remplacerHopital(hopital)
      return hopital
    } catch (cause) {
      const message = cause.status === 401 ? MESSAGE_SESSION_EXPIREE : getErrorMessage(cause)
      throw Object.assign(new Error(message), { status: cause.status })
    }
  }

  async function changerActif(id, actif) {
    const token = localStorage.getItem('token')
    if (!token) throw Object.assign(new Error(MESSAGE_SESSION_EXPIREE), { status: 401 })

    try {
      const reponse = await envoyerEnAdmin(`/hopitaux/${encodeURIComponent(id)}/actif`, token, {
        method: 'PATCH',
        corps: { actif },
      })
      await lireReponse(reponse, actif ? 'Échec de la réactivation' : 'Échec de la désactivation')
    } catch (cause) {
      const message = cause.status === 401 ? MESSAGE_SESSION_EXPIREE : getErrorMessage(cause)
      throw Object.assign(new Error(message), { status: cause.status })
    }
    await fetchHopitaux(true)
  }

  function televerserPhoto(id, fichier) {
    const corps = new FormData()
    corps.append('image', fichier)
    return requetePhoto(id, { method: 'PUT', corps }, 'Échec de l’envoi de la photo')
  }

  function retirerPhoto(id) {
    return requetePhoto(id, { method: 'DELETE' }, 'Échec du retrait de la photo')
  }

  async function ajouterPhotoApresCreation(hopital, photo) {
    try {
      return await televerserPhoto(hopital.id, photo)
    } catch (cause) {
      erreurEnvoi.value =
        `L’hôpital ${hopital.nom} a été ajouté, mais pas sa photo (${cause.message}). ` +
        'Vous pouvez la réessayer depuis la liste des hôpitaux.'
      return hopital
    }
  }

  async function soumettreFormulaire(envoyer) {
    if (envoiEnCours.value) return null

    erreurEnvoi.value = ''
    reconnexionRequise.value = false
    const token = localStorage.getItem('token')
    if (!token) {
      demanderReconnexion()
      return null
    }

    envoiEnCours.value = true
    try {
      return await envoyer(token)
    } catch (cause) {
      if (cause.status === 401) demanderReconnexion()
      else erreurEnvoi.value = getErrorMessage(cause)
      return null
    } finally {
      envoiEnCours.value = false
    }
  }

  function ajouterHopital(formulaire, photo = null) {
    return soumettreFormulaire(async (token) => {
      const reponse = await envoyerEnAdmin('/hopitaux', token, { corps: corpsHopital(formulaire) })
      const resultat = await lireReponse(reponse, 'Échec de l’ajout de l’hôpital')
      const hopital = resultat?.data?.hopital

      if (reponse.status !== 201 || hopital?.id == null) {
        throw new Error('Création non confirmée. Actualisez la liste des hôpitaux.')
      }
      hopitaux.value = [...hopitaux.value, hopital]
      return photo ? await ajouterPhotoApresCreation(hopital, photo) : hopital
    })
  }

  function modifierHopital(id, formulaire) {
    return soumettreFormulaire(async (token) => {
      const reponse = await envoyerEnAdmin(`/hopitaux/${encodeURIComponent(id)}`, token, {
        method: 'PUT',
        corps: corpsHopital(formulaire),
      })
      const hopital = (await lireReponse(reponse, 'Échec de la modification de l’hôpital'))?.data?.hopital

      if (hopital?.id == null) {
        throw new Error('Modification non confirmée. Actualisez la liste des hôpitaux.')
      }
      remplacerHopital(hopital)
      return hopital
    })
  }

  function demanderReconnexion() {
    erreurEnvoi.value = MESSAGE_SESSION_EXPIREE
    reconnexionRequise.value = true
  }

  async function selectionnerHopital(hopital) {
    const demande = ++demandeEmplacements
    hopitalSelectionne.value = hopital
    emplacements.value = []
    erreurEmplacements.value = ''
    chargementEmplacements.value = true

    try {
      const resultat = await lireReponse(
        await lireEnAdmin(`/hopitaux/${encodeURIComponent(hopital.id)}/emplacements`),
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
    erreurEnvoi.value = ''
    reconnexionRequise.value = false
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
    erreurEnvoi,
    reconnexionRequise,
    fetchHopitaux,
    ajouterHopital,
    modifierHopital,
    televerserPhoto,
    retirerPhoto,
    changerActif,
    selectionnerHopital,
    reinitialiser,
  }
})
