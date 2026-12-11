// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useEtagesStore } from '../src/stores/etages.js'
import { mockEtagesData } from '../src/data/mockEtages.js'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  localStorage.setItem('token', 'test-jwt-token')
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Store des étages — chargement par hôpital', () => {
  it('demande les étages par id d’hôpital et sélectionne le rez-de-chaussée', async () => {
    const store = useEtagesStore()
    const etages = [{ id: 5, niveau: 1, pins: [] }, { id: 4, niveau: 0, pins: [] }]
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => etages })

    await store.fetchEtagesByHospital(9)

    expect(fetch.mock.calls[0][0]).toMatch(/\/etages\?hopital_id=9$/)
    expect(store.etages).toEqual(etages)
    expect(store.currentEtage.id).toBe(4)
  })

  it('se replie sur les plans de démonstration du même id quand le serveur est injoignable', async () => {
    const store = useEtagesStore()
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))

    const etages = await store.fetchEtagesByHospital(1)

    expect(etages).toEqual(mockEtagesData[1])
    expect(etages.length).toBeGreaterThan(0)
  })

  it('n’affiche aucun plan pour un hôpital sans id, sans appeler le serveur', async () => {
    const store = useEtagesStore()
    store.etages = [{ id: 1 }]

    expect(await store.fetchEtagesByHospital(undefined)).toEqual([])
    expect(store.etages).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('Store des étages (useEtagesStore)', () => {
  it('téléverse une nouvelle image d\'étage avec succès', async () => {
    const store = useEtagesStore()
    store.etages = [
      { id: 1, nom: 'RDC', image_url: null, image_public_id: null },
      { id: 2, nom: '2e', image_url: null, image_public_id: null },
    ]
    store.currentEtage = store.etages[0]

    const mockResponse = {
      id: 1,
      nom: 'RDC',
      image_url: 'https://res.cloudinary.com/demo/image/upload/v1/etages/plan1.png',
      image_public_id: 'etages/plan1',
    }

    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    })

    const file = new File(['fake-content'], 'plan.png', { type: 'image/png' })
    const result = await store.uploadEtageImage(1, file)

    const callArgs = fetch.mock.calls[0]
    expect(callArgs[0]).toContain('/etages/1/image')
    expect(callArgs[1].method).toBe('PUT')
    expect(callArgs[1].headers['Authorization']).toBe('Bearer test-jwt-token')
    expect(callArgs[1].body).toBeInstanceOf(FormData)

    expect(result.image_url).toBe(mockResponse.image_url)
    expect(store.currentEtage.image_url).toBe(mockResponse.image_url)
    expect(store.etages[0].image_url).toBe(mockResponse.image_url)
  })

  it('lève une erreur si le backend retourne une erreur HTTP', async () => {
    const store = useEtagesStore()

    fetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: "L'image ne doit pas dépasser 5 Mo" }),
    })

    const file = new File(['content'], 'plan.png', { type: 'image/png' })
    await expect(store.uploadEtageImage(1, file)).rejects.toThrow("L'image ne doit pas dépasser 5 Mo")
  })

  it('supprime l\'image d\'un étage avec succès', async () => {
    const store = useEtagesStore()
    store.etages = [
      { id: 1, nom: 'RDC', image_url: 'https://example.com/plan.png', image_public_id: 'etages/123', pins: [{ id: 10 }] },
    ]
    store.currentEtage = store.etages[0]

    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 1, image_url: null, image_public_id: null }),
    })

    await store.deleteEtageImage(1)

    const callArgs = fetch.mock.calls[0]
    expect(callArgs[0]).toContain('/etages/1/image')
    expect(callArgs[1].method).toBe('DELETE')

    expect(store.currentEtage.image_url).toBeNull()
    expect(store.currentEtage.pins).toEqual([])
    expect(store.etages[0].image_url).toBeNull()
  })

  it('crée un pin avec succès et l\'ajoute au currentEtage', async () => {
    const store = useEtagesStore()
    store.etages = [{ id: 1, nom: 'RDC', pins: [] }]
    store.currentEtage = store.etages[0]

    const mockPin = {
      id: 99,
      hopital_id: 1,
      etage_id: 1,
      emplacement_id: 10,
      x: 0.35,
      y: 0.45,
      no_local_pavillon: 'CHUL-RC-001',
      lieu_specifique: 'Hall',
    }

    fetch.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => mockPin,
    })

    const result = await store.createPin(1, 10, 0.35, 0.45)

    const callArgs = fetch.mock.calls[0]
    expect(callArgs[0]).toContain('/pins')
    expect(callArgs[1].method).toBe('POST')
    expect(JSON.parse(callArgs[1].body)).toEqual({
      etage_id: 1,
      emplacement_id: 10,
      x: 0.35,
      y: 0.45,
    })

    expect(result.id).toBe(99)
    expect(store.currentEtage.pins.map((pin) => pin.id)).toEqual([99])
    expect(store.etages[0].pins[0].id).toBe(99)
  })

  it('supprime un pin avec succès et retire du currentEtage', async () => {
    const store = useEtagesStore()
    store.etages = [
      {
        id: 1,
        nom: 'RDC',
        pins: [
          { id: 99, emplacement_id: 10 },
          { id: 100, emplacement_id: 11 },
        ],
      },
    ]
    store.currentEtage = store.etages[0]
    store.selectedPin = store.currentEtage.pins[0]

    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 99 }),
    })

    await store.deletePin(99)

    const callArgs = fetch.mock.calls[0]
    expect(callArgs[0]).toContain('/pins/99')
    expect(callArgs[1].method).toBe('DELETE')

    expect(store.currentEtage.pins.map((pin) => pin.id)).toEqual([100])
    expect(store.selectedPin).toBeNull()
  })

  it('crée un étage et le trie par niveau dans la liste', async () => {
    const store = useEtagesStore()
    store.etages = [{ id: 1, hopital_id: 4, niveau: 2, nom: '2e étage', pins: [] }]

    fetch.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 2, hopital_id: 4, niveau: 0, nom: 'Rez-de-chaussée' }),
    })

    const created = await store.createEtage({ hopital_id: 4, niveau: 0, nom: 'Rez-de-chaussée' })

    expect(created.id).toBe(2)
    expect(fetch.mock.calls[0][1].method).toBe('POST')
    expect(store.etages.map((e) => e.niveau)).toEqual([0, 2])
  })

  it.each([
    [false, 2],
    [true, 1],
  ])('changerActif(%s) garde l’étage dans la liste et met à jour son état', async (actif, idCourantAttendu) => {
    const store = useEtagesStore()
    store.etages = [
      { id: 1, hopital_id: 4, niveau: 0, nom: 'RDC', pins: [] },
      { id: 2, hopital_id: 4, niveau: 1, nom: '1er étage', pins: [] },
    ]
    store.currentEtage = store.etages[0]
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: 1, actif }) })

    await store.changerActif(1, actif)

    expect(fetch.mock.calls[0][0]).toMatch(/\/etages\/1\/actif$/)
    expect(fetch.mock.calls[0][1].method).toBe('PATCH')
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ actif })
    expect(store.etages.map((e) => e.actif)).toEqual([actif, undefined])
    expect(store.currentEtage.id).toBe(idCourantAttendu)
  })

  it('changerActif remonte le message du serveur et ne change rien', async () => {
    const store = useEtagesStore()
    store.etages = [{ id: 1, nom: 'RDC', pins: [] }]
    fetch.mockResolvedValue({ ok: false, status: 403, json: async () => ({ message: 'Accès refusé' }) })

    await expect(store.changerActif(1, false)).rejects.toThrow('Accès refusé')
    expect(store.etages[0].actif).toBeUndefined()
  })

  it.each([
    [false, /\/etages\?hopital_id=9$/, undefined],
    [true, /\/etages\?hopital_id=9&tous=true$/, { headers: { Authorization: 'Bearer test-jwt-token' } }],
  ])('fetchEtagesByHospital avec tous=%s', async (tous, url, options) => {
    const store = useEtagesStore()
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => [{ id: 1, niveau: 0 }] })

    await store.fetchEtagesByHospital(9, tous)

    expect(fetch.mock.calls[0][0]).toMatch(url)
    expect(fetch.mock.calls[0][1]).toEqual(options)
  })
})
