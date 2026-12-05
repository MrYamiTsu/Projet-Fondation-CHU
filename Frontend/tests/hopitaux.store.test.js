// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { useEmplacementsStore } from '../src/stores/emplacements.js'

const reponse = (status, corps) => ({ ok: status < 400, status, json: async () => corps })

let store

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  localStorage.setItem('token', 'jeton-admin')
  vi.stubGlobal('fetch', vi.fn())
  store = useHopitauxStore()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Store des hôpitaux', () => {
  it('charge la liste depuis data.hopitaux', async () => {
    fetch.mockResolvedValue(reponse(200, { data: { hopitaux: [{ id: 1, acronyme: 'CHUL', nom: 'CHUL' }] } }))

    await store.fetchHopitaux()

    expect(store.hopitaux).toEqual([{ id: 1, acronyme: 'CHUL', nom: 'CHUL' }])
    expect(store.erreur).toBe('')
    expect(store.chargement).toBe(false)
  })

  it('signale une réponse au mauvais format au lieu d’afficher une liste vide', async () => {
    fetch.mockResolvedValue(reponse(200, [{ id: 1 }]))

    await store.fetchHopitaux()

    expect(store.hopitaux).toEqual([])
    expect(store.erreur).toMatch(/Réponse inattendue/)
  })

  it('traduit une panne réseau en message clair', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    await store.fetchHopitaux()

    expect(store.erreur).toBe('Serveur injoignable. Vérifiez votre connexion.')
  })

  it('ajoute un hôpital avec le jeton et des valeurs nettoyées', async () => {
    fetch.mockResolvedValue(reponse(201, { data: { hopital: { id: 7, acronyme: 'HX', nom: 'Hôpital X' } } }))

    const hopital = await store.ajouterHopital({ acronyme: ' HX ', nom: ' Hôpital X ' })

    expect(hopital).toEqual({ id: 7, acronyme: 'HX', nom: 'Hôpital X' })
    expect(store.hopitaux).toEqual([hopital])
    const [url, options] = fetch.mock.calls[0]
    expect(url).toMatch(/\/hopitaux$/)
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer jeton-admin')
    expect(JSON.parse(options.body)).toEqual({ acronyme: 'HX', nom: 'Hôpital X' })
  })

  it('refuse l’ajout sans jeton, sans appeler le serveur', async () => {
    localStorage.clear()

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X' })

    expect(hopital).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    expect(store.reconnexionRequise).toBe(true)
  })

  it('demande de se reconnecter quand le serveur répond 401 à l’ajout', async () => {
    fetch.mockResolvedValue(reponse(401, { erreur: 'Token invalide ou expiré' }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X' })

    expect(hopital).toBeNull()
    expect(store.reconnexionRequise).toBe(true)
    expect(store.erreurAjout).not.toBe('')
  })

  it('ne propose pas de se reconnecter pour un acronyme déjà pris, et oublie une demande précédente', async () => {
    fetch
      .mockResolvedValueOnce(reponse(401, { erreur: 'Token invalide ou expiré' }))
      .mockResolvedValueOnce(reponse(409, { erreur: "Un hôpital avec l'acronyme « CHUL » existe déjà" }))

    await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X' })
    await store.ajouterHopital({ acronyme: 'CHUL', nom: 'CHUL' })

    expect(store.reconnexionRequise).toBe(false)
    expect(store.erreurAjout).toBe("Un hôpital avec l'acronyme « CHUL » existe déjà")
  })

  it('affiche le message d’erreur du serveur quand l’ajout est refusé', async () => {
    fetch.mockResolvedValue(reponse(403, { erreur: 'Accès refusé : droits administrateur requis' }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X' })

    expect(hopital).toBeNull()
    expect(store.hopitaux).toEqual([])
    expect(store.erreurAjout).toBe('Accès refusé : droits administrateur requis')
    expect(store.envoiEnCours).toBe(false)
  })

  it('charge les emplacements de l’hôpital choisi', async () => {
    fetch.mockResolvedValue(reponse(200, { data: { emplacements: [{ id: 4 }] } }))

    await store.selectionnerHopital({ id: 2, nom: 'HSFA' })

    expect(fetch.mock.calls[0][0]).toMatch(/\/hopitaux\/2\/emplacements$/)
    expect(store.hopitalSelectionne).toEqual({ id: 2, nom: 'HSFA' })
    expect(store.emplacements).toEqual([{ id: 4 }])
    expect(store.chargementEmplacements).toBe(false)
  })

  it('ignore la réponse d’un hôpital choisi avant le dernier', async () => {
    let terminerPremier
    fetch
      .mockImplementationOnce(() => new Promise((resolve) => { terminerPremier = resolve }))
      .mockResolvedValueOnce(reponse(200, { data: { emplacements: [{ id: 20 }] } }))

    const premier = store.selectionnerHopital({ id: 1 })
    await store.selectionnerHopital({ id: 2 })
    terminerPremier(reponse(200, { data: { emplacements: [{ id: 10 }] } }))
    await premier

    expect(store.hopitalSelectionne).toEqual({ id: 2 })
    expect(store.emplacements).toEqual([{ id: 20 }])
  })

  it('réinitialise la sélection, les emplacements et les erreurs, en ignorant une réponse encore en vol', async () => {
    fetch.mockResolvedValueOnce(reponse(403, { erreur: 'Accès refusé' }))
    await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X' })
    let terminer
    fetch.mockImplementationOnce(() => new Promise((resolve) => { terminer = resolve }))
    const selection = store.selectionnerHopital({ id: 2 })

    store.reinitialiser()
    terminer(reponse(200, { data: { emplacements: [{ id: 4 }] } }))
    await selection

    expect(store.erreurAjout).toBe('')
    expect(store.hopitalSelectionne).toBeNull()
    expect(store.emplacements).toEqual([])
    expect(store.chargementEmplacements).toBe(false)
    expect(store.erreurEmplacements).toBe('')
  })

  it('affiche l’erreur 404 du serveur pour un hôpital introuvable', async () => {
    fetch.mockResolvedValue(reponse(404, { erreur: 'Hôpital introuvable' }))

    await store.selectionnerHopital({ id: 99 })

    expect(store.emplacements).toEqual([])
    expect(store.erreurEmplacements).toBe('Hôpital introuvable')
  })
})

describe('Store des emplacements — liste des hôpitaux', () => {
  it('lit le format { data: { hopitaux } } du serveur', async () => {
    fetch.mockResolvedValue(reponse(200, { data: { hopitaux: [{ id: 1, acronyme: 'CHUL', nom: 'CHUL' }] } }))
    const emplacements = useEmplacementsStore()

    await emplacements.fetchHospitals()

    expect(emplacements.hopitaux).toEqual([{ id: 1, nom: 'CHUL' }])
    expect(emplacements.erreur).toBe('')
  })
})
