// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { useEmplacementsStore } from '../src/stores/emplacements.js'

const reponse = (status, corps) => ({ ok: status < 400, status, json: async () => corps })

const ADRESSE = { adresse: '1 rue A', ville: 'Québec', province: 'QC', code_postal: '', latitude: '', longitude: '' }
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

    const hopital = await store.ajouterHopital({
      acronyme: ' HX ',
      nom: ' Hôpital X ',
      adresse: ' 1 rue A ',
      ville: ' Québec ',
      province: 'QC',
      code_postal: ' g1v4g2 ',
      latitude: ' 46,8123 ',
      longitude: '-71,2345',
    })

    expect(hopital).toEqual({ id: 7, acronyme: 'HX', nom: 'Hôpital X' })
    expect(store.hopitaux).toEqual([hopital])
    const [url, options] = fetch.mock.calls[0]
    expect(url).toMatch(/\/hopitaux$/)
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer jeton-admin')
    expect(JSON.parse(options.body)).toEqual({
      acronyme: 'HX',
      nom: 'Hôpital X',
      adresse: '1 rue A',
      ville: 'Québec',
      province: 'QC',
      code_postal: 'G1V 4G2',
      latitude: 46.8123,
      longitude: -71.2345,
      icone: null,
      nom_court: null,
      specialite: null,
      quartier: null,
    })
  })

  it('envoie l’apparence nettoyée, et null pour les champs vides', async () => {
    fetch.mockResolvedValue(reponse(201, { data: { hopital: { id: 7 } } }))

    await store.ajouterHopital({
      acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, icone: ' fa-solid fa-eye ', nom_court: ' X ', specialite: '  ', quartier: 'Montcalm',
    })

    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
      icone: 'fa-solid fa-eye', nom_court: 'X', specialite: null, quartier: 'Montcalm',
    })
  })

  it('envoie null pour le code postal et les coordonnées laissés vides', async () => {
    fetch.mockResolvedValue(reponse(201, { data: { hopital: { id: 7 } } }))

    await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })

    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ code_postal: null, latitude: null, longitude: null })
  })

  it('refuse l’ajout sans jeton, sans appeler le serveur', async () => {
    localStorage.clear()

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })

    expect(hopital).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    expect(store.reconnexionRequise).toBe(true)
  })

  it('demande de se reconnecter quand le serveur répond 401 à l’ajout', async () => {
    fetch.mockResolvedValue(reponse(401, { erreur: 'Token invalide ou expiré' }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })

    expect(hopital).toBeNull()
    expect(store.reconnexionRequise).toBe(true)
    expect(store.erreurEnvoi).not.toBe('')
  })

  it('ne propose pas de se reconnecter pour un acronyme déjà pris, et oublie une demande précédente', async () => {
    fetch
      .mockResolvedValueOnce(reponse(401, { erreur: 'Token invalide ou expiré' }))
      .mockResolvedValueOnce(reponse(409, { erreur: "Un hôpital avec l'acronyme « CHUL » existe déjà" }))

    await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })
    await store.ajouterHopital({ acronyme: 'CHUL', nom: 'CHUL', ...ADRESSE })

    expect(store.reconnexionRequise).toBe(false)
    expect(store.erreurEnvoi).toBe("Un hôpital avec l'acronyme « CHUL » existe déjà")
  })

  it('affiche le message d’erreur du serveur quand l’ajout est refusé', async () => {
    fetch.mockResolvedValue(reponse(403, { erreur: 'Accès refusé : droits administrateur requis' }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })

    expect(hopital).toBeNull()
    expect(store.hopitaux).toEqual([])
    expect(store.erreurEnvoi).toBe('Accès refusé : droits administrateur requis')
    expect(store.envoiEnCours).toBe(false)
  })

  it('charge les emplacements de l’hôpital choisi', async () => {
    fetch.mockResolvedValue(reponse(200, { data: { emplacements: [{ id: 4 }] } }))

    await store.selectionnerHopital({ id: 2, nom: 'HSFA' })

    expect(fetch.mock.calls[0][0]).toMatch(/\/hopitaux\/2\/emplacements\?tous=true$/)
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
    await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })
    let terminer
    fetch.mockImplementationOnce(() => new Promise((resolve) => { terminer = resolve }))
    const selection = store.selectionnerHopital({ id: 2 })

    store.reinitialiser()
    terminer(reponse(200, { data: { emplacements: [{ id: 4 }] } }))
    await selection

    expect(store.erreurEnvoi).toBe('')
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

describe('Store des hôpitaux — modification', () => {
  const CHUL = { id: 1, acronyme: 'CHUL', nom: 'CHUL' }
  const HSFA = { id: 2, acronyme: 'HSFA', nom: 'HSFA' }
  const MODIFIE = { ...CHUL, acronyme: 'CHUL', nom: 'Centre hospitalier' }
  const FORMULAIRE = { acronyme: ' CHUL ', nom: ' Centre hospitalier ', ...ADRESSE, latitude: '46,8', longitude: '-71,2' }

  beforeEach(() => {
    store.hopitaux = [CHUL, HSFA]
  })

  it('envoie un PUT nettoyé sur la route de l’hôpital et remplace l’hôpital et la sélection', async () => {
    store.hopitalSelectionne = CHUL
    fetch.mockResolvedValue(reponse(200, { data: { hopital: MODIFIE } }))

    const hopital = await store.modifierHopital(1, FORMULAIRE)

    expect(hopital).toEqual(MODIFIE)
    expect(store.hopitaux).toEqual([MODIFIE, HSFA])
    expect(store.hopitalSelectionne).toEqual(MODIFIE)
    const [url, options] = fetch.mock.calls[0]
    expect(url).toMatch(/\/hopitaux\/1$/)
    expect(options.method).toBe('PUT')
    expect(options.headers.Authorization).toBe('Bearer jeton-admin')
    expect(JSON.parse(options.body)).toEqual({
      acronyme: 'CHUL',
      nom: 'Centre hospitalier',
      adresse: '1 rue A',
      ville: 'Québec',
      province: 'QC',
      code_postal: null,
      latitude: 46.8,
      longitude: -71.2,
      icone: null,
      nom_court: null,
      specialite: null,
      quartier: null,
    })
  })

  it('ne change pas la sélection quand un autre hôpital est modifié', async () => {
    store.hopitalSelectionne = HSFA
    fetch.mockResolvedValue(reponse(200, { data: { hopital: MODIFIE } }))

    await store.modifierHopital(1, FORMULAIRE)

    expect(store.hopitalSelectionne).toEqual(HSFA)
  })

  it.each([
    [409, "Un hôpital avec l'acronyme « HSFA » existe déjà"],
    [400, 'Le nom est requis'],
  ])('garde la liste et affiche l’erreur %i du serveur', async (status, message) => {
    fetch.mockResolvedValue(reponse(status, { erreur: message }))

    const hopital = await store.modifierHopital(1, FORMULAIRE)

    expect(hopital).toBeNull()
    expect(store.hopitaux).toEqual([CHUL, HSFA])
    expect(store.erreurEnvoi).toBe(message)
    expect(store.reconnexionRequise).toBe(false)
    expect(store.envoiEnCours).toBe(false)
  })

  it('demande de se reconnecter quand le serveur répond 401', async () => {
    fetch.mockResolvedValue(reponse(401, { erreur: 'Token invalide ou expiré' }))

    const hopital = await store.modifierHopital(1, FORMULAIRE)

    expect(hopital).toBeNull()
    expect(store.reconnexionRequise).toBe(true)
    expect(store.hopitaux).toEqual([CHUL, HSFA])
  })

  it('traduit une panne réseau en message clair', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    await store.modifierHopital(1, FORMULAIRE)

    expect(store.erreurEnvoi).toBe('Serveur injoignable. Vérifiez votre connexion.')
  })
})

describe('Store des hôpitaux — photo', () => {
  const PHOTO = new File([new Uint8Array([1, 2])], 'hx.png', { type: 'image/png' })
  const CREE = { id: 7, acronyme: 'HX', nom: 'Hôpital X', image_url: null }
  const AVEC_PHOTO = { ...CREE, image_url: 'https://img/hx.png' }

  it('crée l’hôpital puis téléverse sa photo sur la route image de son id, sans imposer de Content-Type', async () => {
    fetch
      .mockResolvedValueOnce(reponse(201, { data: { hopital: CREE } }))
      .mockResolvedValueOnce(reponse(200, { data: { hopital: AVEC_PHOTO } }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE }, PHOTO)

    expect(hopital).toEqual(AVEC_PHOTO)
    expect(store.hopitaux).toEqual([AVEC_PHOTO])
    expect(store.erreurEnvoi).toBe('')
    const [url, options] = fetch.mock.calls[1]
    expect(url).toMatch(/\/hopitaux\/7\/image$/)
    expect(options.method).toBe('PUT')
    expect(options.headers).toEqual({ Authorization: 'Bearer jeton-admin' })
    expect(options.body.get('image')).toBeInstanceOf(File)
  })

  it('garde l’hôpital créé et explique que la photo a échoué quand le téléversement échoue', async () => {
    fetch
      .mockResolvedValueOnce(reponse(201, { data: { hopital: CREE } }))
      .mockResolvedValueOnce(reponse(400, { erreur: 'L’image doit être au format JPEG, PNG ou WebP' }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE }, PHOTO)

    expect(hopital).toEqual(CREE)
    expect(store.hopitaux).toEqual([CREE])
    expect(store.erreurEnvoi).toContain('L’image doit être au format JPEG, PNG ou WebP')
    expect(store.reconnexionRequise).toBe(false)
    expect(store.envoiEnCours).toBe(false)
  })

  it('n’essaie pas de téléverser la photo si la création échoue', async () => {
    fetch.mockResolvedValueOnce(reponse(409, { erreur: 'Acronyme déjà pris' }))

    const hopital = await store.ajouterHopital({ acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE }, PHOTO)

    expect(hopital).toBeNull()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('remplace l’hôpital dans la liste après un changement de photo', async () => {
    store.hopitaux = [{ id: 1, acronyme: 'CHUL' }, CREE]
    fetch.mockResolvedValueOnce(reponse(200, { data: { hopital: AVEC_PHOTO } }))

    await store.televerserPhoto(7, PHOTO)

    expect(store.hopitaux).toEqual([{ id: 1, acronyme: 'CHUL' }, AVEC_PHOTO])
  })

  it('retire la photo avec DELETE et met la liste à jour', async () => {
    store.hopitaux = [AVEC_PHOTO]
    fetch.mockResolvedValueOnce(reponse(200, { data: { hopital: CREE } }))

    await store.retirerPhoto(7)

    expect(fetch.mock.calls[0][0]).toMatch(/\/hopitaux\/7\/image$/)
    expect(fetch.mock.calls[0][1].method).toBe('DELETE')
    expect(store.hopitaux).toEqual([CREE])
  })

  it.each([
    ['sans jeton', () => localStorage.clear()],
    ['avec un jeton expiré', () => fetch.mockResolvedValueOnce(reponse(401, { erreur: 'Token invalide ou expiré' }))],
  ])('signale une session expirée %s, avec le statut 401', async (_cas, preparer) => {
    store.hopitaux = [AVEC_PHOTO]
    preparer()

    await expect(store.retirerPhoto(7)).rejects.toMatchObject({ status: 401 })
    expect(store.hopitaux).toEqual([AVEC_PHOTO])
  })

  it('traduit une panne réseau en message clair', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(store.televerserPhoto(7, PHOTO)).rejects.toThrow('Serveur injoignable. Vérifiez votre connexion.')
  })
})

describe('Store des hôpitaux — actif', () => {
  it.each([
    [false, /\/hopitaux$/, undefined],
    [true, /\/hopitaux\?tous=true$/, { Authorization: 'Bearer jeton-admin' }],
  ])('fetchHopitaux(%s) demande la bonne liste', async (tous, url, headers) => {
    fetch.mockResolvedValue(reponse(200, { data: { hopitaux: [] } }))

    await store.fetchHopitaux(tous)

    expect(fetch.mock.calls[0][0]).toMatch(url)
    expect(fetch.mock.calls[0][1]?.headers).toEqual(headers)
  })

  it.each([false, true])('changerActif(%s) envoie PATCH puis recharge la liste complète', async (actif) => {
    const hopital = { id: 7, actif }
    fetch
      .mockResolvedValueOnce(reponse(200, { data: { hopital } }))
      .mockResolvedValueOnce(reponse(200, { data: { hopitaux: [hopital] } }))

    await store.changerActif(7, actif)

    const [url, options] = fetch.mock.calls[0]
    expect(url).toMatch(/\/hopitaux\/7\/actif$/)
    expect(options.method).toBe('PATCH')
    expect(JSON.parse(options.body)).toEqual({ actif })
    expect(fetch.mock.calls[1][0]).toMatch(/\/hopitaux\?tous=true$/)
    expect(store.hopitaux).toEqual([hopital])
  })

  it.each([
    ['sans jeton', () => localStorage.clear()],
    ['avec un jeton expiré', () => fetch.mockResolvedValueOnce(reponse(401, { erreur: 'Token invalide ou expiré' }))],
  ])('changerActif rejette %s avec le statut 401, sans recharger', async (_cas, preparer) => {
    preparer()

    await expect(store.changerActif(7, false)).rejects.toMatchObject({ status: 401 })
    expect(fetch.mock.calls.length).toBeLessThanOrEqual(1)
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
