import { describe, it, expect, vi, beforeEach } from 'vitest'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'

const query = vi.fn()
const release = vi.fn()
vi.mock('../api/_db.js', () => ({
  default: {
    query: (...args) => query(...args),
    connect: async () => ({ query: (...args) => query(...args), release }),
  },
}))

const { default: reservations } = await import('../api/reservations.js')
const { default: hopitaux } = await import('../api/hopitaux.js')
const { default: etages } = await import('../api/etages.js')
const { default: emplacements } = await import('../api/emplacements/index.js')
const { default: emplacementParId } = await import('../api/emplacements/[id].js')
const { default: facteurs } = await import('../api/emplacements/facteurs.js')
const { default: utilisateurs } = await import('../api/auth/users.js')
const { default: connexion } = await import('../api/auth/login.js')

const SECRET = 'secret-de-test'
const tokenUser = jwt.sign({ id: 7, role: 'user' }, SECRET)
const tokenAdmin = jwt.sign({ id: 1, role: 'admin' }, SECRET)

function appel(handler, { method = 'GET', route, query: q = {}, token, body } = {}) {
  const req = {
    method,
    url: '/api/test',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    query: route === undefined ? q : { ...q, route },
    body,
  }
  const res = {
    statusCode: 200,
    body: undefined,
    headers: {},
    setHeader(k, v) { this.headers[k] = v },
    status(c) { this.statusCode = c; return this },
    json(b) { this.body = b; return this },
    end() { return this },
  }
  return Promise.resolve(handler(req, res)).then(() => res)
}

const POSITION = { latitude: 46.8, longitude: -71.2 }
const ADRESSE = { adresse: '1 rue A', ville: 'Québec', province: 'QC', code_postal: null }
const VALEURS_ADRESSE = ['1 rue A', 'Québec', 'QC', null]
const SANS_APPARENCE = [null, null, null, null]

beforeEach(() => {
  query.mockReset()
  process.env.JWT_SECRET = SECRET
})

describe('clé JWT absente', () => {
  it('refuse tout jeton (500) au lieu de le vérifier avec une clé par défaut', async () => {
    delete process.env.JWT_SECRET
    const res = await appel(reservations, { route: 'me', token: tokenUser })
    expect(res.statusCode).toBe(500)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('droits sur les fonctions serverless', () => {
  it.each([
    ['GET /reservations/me sans jeton', reservations, { route: 'me' }, 401],
    ['GET /reservations par un utilisateur', reservations, { token: tokenUser }, 403],
    ['POST /hopitaux sans jeton', hopitaux, { method: 'POST', body: {} }, 401],
    ['POST /hopitaux par un utilisateur', hopitaux, { method: 'POST', token: tokenUser, body: {} }, 403],
    ['PUT /hopitaux/1 sans jeton', hopitaux, { method: 'PUT', route: '1', body: {} }, 401],
    ['PUT /hopitaux/1 par un utilisateur', hopitaux, { method: 'PUT', route: '1', token: tokenUser, body: {} }, 403],
    ['POST /emplacements sans jeton', emplacements, { method: 'POST', body: {} }, 401],
    ['PATCH /emplacements/5/actif sans jeton', emplacementParId, { method: 'PATCH', route: 'actif', query: { id: '5' }, body: { actif: false } }, 401],
    ['GET /emplacements/facteurs par un utilisateur', facteurs, { token: tokenUser }, 403],
  ])('%s → %i sans requête', async (_cas, handler, options, statut) => {
    const res = await appel(handler, options)
    expect(res.statusCode).toBe(statut)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('api/reservations', () => {
  it.each(['2026-02-31', '2026-13-01', '2026-4-1', '2026-04-01T00:00'])(
    'POST / refuse la date %s (400) sans requête',
    async (date) => {
      const res = await appel(reservations, {
        method: 'POST',
        token: tokenUser,
        body: { emplacementId: 4, dateDebut: date, dateFin: '2027-01-10' },
      })
      expect(res.statusCode).toBe(400)
      expect(query).not.toHaveBeenCalled()
    },
  )

  it('POST / voit le conflit avec une réservation lue en heure locale par pg (hors UTC)', async () => {
    const tzInitial = process.env.TZ
    process.env.TZ = 'America/Toronto'
    try {
      query
        .mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500 }] })
        .mockResolvedValueOnce({
          rows: [{ id: 2, statut: 'confirmed', date_debut: new Date(2026, 4, 1), date_fin: new Date(2026, 4, 10) }],
        })
      const res = await appel(reservations, {
        method: 'POST',
        token: tokenUser,
        body: { emplacementId: 4, dateDebut: '2026-04-20', dateFin: '2026-05-01' },
      })
      expect(res.statusCode).toBe(409)
    } finally {
      process.env.TZ = tzInitial
    }
  })

  it('GET /me renvoie les réservations de l’utilisateur connecté au format JSON attendu', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, statut: 'pending' }] })
    const res = await appel(reservations, { route: 'me', token: tokenUser })

    expect(res.statusCode).toBe(200)
    expect(res.body.data.reservations).toEqual([{ id: 3, statut: 'pending' }])
    expect(query.mock.calls[0][1]).toEqual([7])
  })

  it('POST / crée une réservation (201) avec le prix calculé par le serveur, sans tenir compte du prix envoyé', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 9, statut: 'pending' }] })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-01-10', prix: 1 },
    })
    expect(res.statusCode).toBe(201)
    expect(res.body.data.reservation.id).toBe(9)
    expect(query.mock.calls[0][1]).toEqual([4])
    expect(query.mock.calls[2][1]).toEqual([4, 7, '2027-01-01', '2027-01-10', 36500])
  })

  it('POST / accepte une réservation d’un seul jour, comme Express, et la facture une année entière', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 9 }] })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-01-01' },
    })
    expect(res.statusCode).toBe(201)
    expect(query.mock.calls[2][1][4]).toBe(36500)
  })

  it.each([
    ['d’un hôpital inactif', { hopital_actif: false, emplacement_actif: true }],
    ['inactif', { hopital_actif: true, emplacement_actif: false }],
  ])('POST / refuse une réservation sur un emplacement %s (409)', async (_cas, etat) => {
    query.mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500, ...etat }] })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-01-10' },
    })
    expect(res.statusCode).toBe(409)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('POST / refuse une date de fin avant la date de début (400)', async () => {
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-10', dateFin: '2027-01-01' },
    })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('POST / enregistre un prix null si l’emplacement n’a pas de valeur toponymique', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ valeur_toponymique: null }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 9 }] })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-01-10' },
    })
    expect(res.statusCode).toBe(201)
    expect(query.mock.calls[2][1][4]).toBeNull()
  })

  it('POST / emplacement inexistant → 404 sans insertion', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 999, dateDebut: '2027-01-01', dateFin: '2027-01-10' },
    })
    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBe('Emplacement introuvable')
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('POST / refuse un chevauchement (409)', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500 }] })
      .mockResolvedValueOnce({
        rows: [{ id: 1, statut: 'confirmed', date_debut: '2027-01-10', date_fin: '2027-01-20' }],
      })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-02-01' },
    })
    expect(res.statusCode).toBe(409)
  })

  it('PUT /me/:id modifie une réservation en attente et recalcule le prix avec la valeur actuelle', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 5, utilisateur_id: 7, statut: 'pending', emplacement_id: 4 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500 }] })
      .mockResolvedValueOnce({ rows: [{ id: 5, date_debut: '2027-03-01' }] })
    const res = await appel(reservations, {
      method: 'PUT',
      route: 'me/5',
      token: tokenUser,
      body: { dateDebut: '2027-03-01', dateFin: '2027-03-10' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.body.data.reservation.id).toBe(5)
    expect(query.mock.calls[3][1]).toEqual(['2027-03-01', '2027-03-10', 5, 7, 36500])
  })

  it('PATCH /me/:id/cancel', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, statut: 'cancelled' }] })
    const res = await appel(reservations, { method: 'PATCH', route: 'me/5/cancel', token: tokenUser })
    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[0][1]).toEqual([5, 7])
  })

  it('PATCH /:id/confirm par un admin', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 5, emplacement_id: 4, date_debut: '2027-01-01', date_fin: '2027-01-05' }] })
      .mockResolvedValueOnce({ rows: [{ valeur_toponymique: 36500, hopital_actif: true, emplacement_actif: true }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 5, statut: 'confirmed' }] })
    const res = await appel(reservations, { method: 'PATCH', route: '5/confirm', token: tokenAdmin })
    expect(res.statusCode).toBe(200)
    expect(res.body.data.reservation.statut).toBe('confirmed')
  })

  it.each([
    ['PATCH /:id/confirm', { method: 'PATCH', route: '5/confirm', token: tokenAdmin }],
    ['PUT /me/:id', { method: 'PUT', route: 'me/5', token: tokenUser, body: { dateDebut: '2027-03-01', dateFin: '2027-03-10' } }],
  ])('%s refuse une réservation en attente sur un élément désactivé (409)', async (_cas, requete) => {
    for (const etat of [{ hopital_actif: false }, { emplacement_actif: false }]) {
      query.mockReset()
      query.mockImplementation(async (sql) => {
        if (/FROM emplacement e/.test(sql)) return { rows: [{ valeur_toponymique: 36500, ...etat }] }
        if (/UPDATE/.test(sql)) return { rows: [{ id: 5 }] }
        return { rows: [{ id: 5, utilisateur_id: 7, statut: 'pending', emplacement_id: 4, date_debut: '2027-01-01', date_fin: '2027-01-05' }] }
      })
      const res = await appel(reservations, requete)
      expect(res.statusCode).toBe(409)
      expect(query.mock.calls.some(([sql]) => /UPDATE/.test(sql))).toBe(false)
    }
  })

  it('route inconnue → 404 JSON (jamais de HTML)', async () => {
    const res = await appel(reservations, { method: 'DELETE', route: 'me' })
    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBeTruthy()
  })
})

describe('api/hopitaux', () => {
  it('GET liste les hôpitaux au même format que le backend Express', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1, nom: 'CHUL' }] })
    const res = await appel(hopitaux)
    expect(res.statusCode).toBe(200)
    expect(res.body.data).toEqual({ hopitaux: [{ id: 1, nom: 'CHUL' }], count: 1 })
  })

  it('GET /:id/emplacements renvoie les emplacements calculés de l’hôpital', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 2, nom: 'HSFA' }] })
      .mockResolvedValueOnce({ rows: [{ id: 9, superficie_ajuste: 875, poid_relatif: 0.2 }] })
    const res = await appel(hopitaux, { route: '2/emplacements' })

    expect(res.statusCode).toBe(200)
    expect(res.body.data).toEqual({
      hopital: { id: 2, nom: 'HSFA' },
      emplacements: [{ id: 9, superficie_ajuste: 875, poid_relatif: 0.2 }],
      count: 1,
    })
    expect(query.mock.calls[1][1]).toEqual([2, false])
  })

  it('GET /:id/emplacements d’un hôpital inexistant → 404', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(hopitaux, { route: '99/emplacements' })
    expect(res.statusCode).toBe(404)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['public', {}, undefined, 200, [false]],
    ['admin avec tous=true', { tous: 'true' }, tokenAdmin, 200, [true]],
    ['tous=true sans jeton', { tous: 'true' }, undefined, 401, undefined],
    ['tous=true non admin', { tous: 'true' }, tokenUser, 403, undefined],
  ])('GET liste %s', async (_cas, q, token, status, params) => {
    query.mockResolvedValue({ rows: [] })
    const res = await appel(hopitaux, { query: q, token })
    expect(res.statusCode).toBe(status)
    expect(query.mock.calls[0]?.[1]).toEqual(params)
  })

  it.each([
    ['cache au public', {}, undefined, 404],
    ['montre à un admin', { tous: 'true' }, tokenAdmin, 200],
  ])('GET /:id/emplacements d’un hôpital inactif : %s', async (_cas, q, token, status) => {
    query.mockResolvedValueOnce({ rows: [{ id: 2, actif: false }] }).mockResolvedValueOnce({ rows: [] })
    const res = await appel(hopitaux, { route: '2/emplacements', query: q, token })
    expect(res.statusCode).toBe(status)
  })

  it.each([
    ['cache au public', {}, undefined, 404],
    ['montre à un admin', { tous: 'true' }, tokenAdmin, 200],
    ['refuse tous=true sans jeton', { tous: 'true' }, undefined, 401],
  ])('GET /:id d’un hôpital inactif : %s', async (_cas, q, token, status) => {
    query.mockResolvedValueOnce({ rows: [{ id: 2, actif: false }] })
    const res = await appel(hopitaux, { route: '2', query: q, token })
    expect(res.statusCode).toBe(status)
  })

  it.each([
    ['sans jeton', undefined, { actif: false }, 401],
    ['par un utilisateur', tokenUser, { actif: false }, 403],
    ['sans booléen', tokenAdmin, { actif: 'false' }, 400],
    ['sans corps', tokenAdmin, undefined, 400],
  ])('PATCH /:id/actif refuse la requête %s', async (_cas, token, body, status) => {
    const res = await appel(hopitaux, { method: 'PATCH', route: '3/actif', token, body })
    expect(res.statusCode).toBe(status)
    expect(query).not.toHaveBeenCalled()
  })

  it('PATCH /:id/actif d’un hôpital inexistant → 404', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(hopitaux, { method: 'PATCH', route: '99/actif', token: tokenAdmin, body: { actif: true } })
    expect(res.statusCode).toBe(404)
  })

  it.each([false, true])('PATCH /:id/actif enregistre actif = %s', async (actif) => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, actif }] })
    const res = await appel(hopitaux, { method: 'PATCH', route: '3/actif', token: tokenAdmin, body: { actif } })
    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[0][1]).toEqual([actif, 3])
    expect(query.mock.calls[0][0]).toMatch(/UPDATE emplacement SET actif = \$1 WHERE composante_id = \(SELECT id FROM hopital_modifie\)/)
    expect(res.body.data.hopital.actif).toBe(actif)
  })

  it('GET /abc/emplacements → 400 sans requête', async () => {
    const res = await appel(hopitaux, { route: 'abc/emplacements' })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  const HOPITAL = { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, ...POSITION }

  it.each([
    ['champs manquants', {}],
    ['acronyme trop long', { ...HOPITAL, acronyme: 'A'.repeat(51) }],
    ['nom trop long', { ...HOPITAL, nom: 'N'.repeat(256) }],
    ['adresse absente', { ...HOPITAL, adresse: undefined }],
    ['longitude hors limites', { ...HOPITAL, latitude: 0, longitude: 181 }],
  ])('POST admin avec %s → 400 sans écriture', async (_cas, body) => {
    const res = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('POST admin → 201 avec des valeurs nettoyées et les coordonnées saisies', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 7, acronyme: 'HX', nom: 'Hôpital X' }] })
    const res = await appel(hopitaux, {
      method: 'POST',
      token: tokenAdmin,
      body: {
        acronyme: ' HX ',
        nom: ' Hôpital X ',
        adresse: ' 1 rue A ',
        ville: ' Québec ',
        province: 'qc',
        code_postal: 'g1v4g2',
        latitude: '46,7725',
        longitude: -71.2785,
      },
    })

    expect(res.statusCode).toBe(201)
    expect(res.body.data.hopital.id).toBe(7)
    expect(query.mock.calls[0][1]).toEqual([
      'HX', 'Hôpital X', '1 rue A', 'Québec', 'QC', 'G1V 4G2', 46.7725, -71.2785, ...SANS_APPARENCE,
    ])
  })

  it('POST admin → enregistre l’apparence nettoyée', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 7 }] })
    await appel(hopitaux, {
      method: 'POST',
      token: tokenAdmin,
      body: { ...HOPITAL, icone: ' fa-solid fa-eye ', nom_court: ' X ', specialite: '', quartier: 'Montcalm' },
    })

    expect(query.mock.calls[0][1].slice(-4)).toEqual(['fa-solid fa-eye', 'X', null, 'Montcalm'])
  })

  it.each([
    ['une icône qui n’est pas une classe Font Awesome', { icone: 'fa-eye" onmouseover="x' }],
    ['un quartier trop long', { quartier: 'Q'.repeat(101) }],
  ])('POST et PUT admin avec %s → 400 sans écriture', async (_cas, apparence) => {
    const creation = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body: { ...HOPITAL, ...apparence } })
    const modification = await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { ...HOPITAL, ...apparence } })

    expect([creation.statusCode, modification.statusCode]).toEqual([400, 400])
    expect(query).not.toHaveBeenCalled()
  })

  it('POST sur une sous-route inconnue → 404', async () => {
    const res = await appel(hopitaux, { method: 'POST', route: 'autre', token: tokenAdmin, body: {} })
    expect(res.statusCode).toBe(404)
  })

  it.each([
    ['un id invalide', 'abc', HOPITAL],
    ['des champs manquants', '1', { acronyme: 'HX', ...POSITION }],
  ])('PUT admin avec %s → 400 sans écriture', async (_cas, route, body) => {
    const res = await appel(hopitaux, { method: 'PUT', route, token: tokenAdmin, body })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('PUT admin sans latitude → 400 avec un message clair, sans écriture', async () => {
    const res = await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { ...HOPITAL, latitude: '' } })

    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe('La latitude est obligatoire')
    expect(query).not.toHaveBeenCalled()
  })

  it('PUT admin d’un hôpital inexistant → 404', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(hopitaux, { method: 'PUT', route: '99', token: tokenAdmin, body: HOPITAL })
    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBe('Hôpital introuvable')
  })

  const HOPITAL_ACTUEL = { id: 3, acronyme: 'HX', nom: 'X', ...ADRESSE, latitude: 46.81, longitude: -71.21 }

  it('PUT admin sans adresse → 200 en gardant l’adresse actuelle et en enregistrant les coordonnées saisies', async () => {
    query
      .mockResolvedValueOnce({ rows: [HOPITAL_ACTUEL] })
      .mockResolvedValueOnce({ rows: [{ id: 3, acronyme: 'HX', nom: 'Hôpital X' }] })
    const res = await appel(hopitaux, {
      method: 'PUT',
      route: '3',
      token: tokenAdmin,
      body: { acronyme: ' HX ', nom: ' Hôpital X ', latitude: '46,9', longitude: '-71,3' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.body.data).toEqual({ hopital: { id: 3, acronyme: 'HX', nom: 'Hôpital X' } })
    expect(query.mock.calls[1][1]).toEqual(['HX', 'Hôpital X', ...VALEURS_ADRESSE, 46.9, -71.3, ...SANS_APPARENCE, 3])
  })

  it('PUT admin avec une partie d’adresse → les autres parties actuelles sont gardées', async () => {
    query.mockResolvedValueOnce({ rows: [HOPITAL_ACTUEL] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, {
      method: 'PUT',
      route: '3',
      token: tokenAdmin,
      body: { acronyme: 'HX', nom: 'X', ville: 'Lévis', ...POSITION },
    })

    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', '1 rue A', 'Lévis', 'QC', null, 46.8, -71.2, ...SANS_APPARENCE, 3])
  })

  it('PUT admin d’une ligne sans colonnes ville, province ni code postal → aucune erreur sans adresse envoyée', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, acronyme: 'HX', adresse: '1 rue A, Québec', latitude: 46.81, longitude: -71.21 }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
    const res = await appel(hopitaux, {
      method: 'PUT',
      route: '3',
      token: tokenAdmin,
      body: { acronyme: 'HX', nom: 'X', ...POSITION },
    })

    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', '1 rue A, Québec', null, null, null, 46.8, -71.2, ...SANS_APPARENCE, 3])
  })

  const doublonAcronyme = () =>
    Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_acronyme_unique_lower' })

  it('POST admin avec un acronyme déjà pris → 409', async () => {
    query.mockRejectedValueOnce(doublonAcronyme())
    const res = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body: { ...HOPITAL, acronyme: 'CHUL', nom: 'Hôpital' } })

    expect(res.statusCode).toBe(409)
    expect(res.body.message).toBe('Un hôpital avec l\'acronyme « CHUL » existe déjà')
  })

  const APPARENCE = { icone: 'fa-solid fa-eye', nom_court: 'X', specialite: 'Ophtalmologie', quartier: 'Montcalm' }

  it('PUT admin sans apparence → conserve l’apparence actuelle', async () => {
    query.mockResolvedValueOnce({ rows: [{ ...HOPITAL_ACTUEL, ...APPARENCE }] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: HOPITAL })

    expect(query.mock.calls[1][1].slice(-5, -1)).toEqual(['fa-solid fa-eye', 'X', 'Ophtalmologie', 'Montcalm'])
  })

  it('PUT admin avec des champs d’apparence vides ou à null → les efface, et garde les autres', async () => {
    query.mockResolvedValueOnce({ rows: [{ ...HOPITAL_ACTUEL, ...APPARENCE }] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, {
      method: 'PUT',
      route: '3',
      token: tokenAdmin,
      body: { ...HOPITAL, icone: '', nom_court: null, quartier: 'Limoilou' },
    })

    expect(query.mock.calls[1][1].slice(-5, -1)).toEqual([null, null, 'Ophtalmologie', 'Limoilou'])
  })

  it('PUT admin avec un acronyme déjà pris → 409', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 2, acronyme: 'HX', ...ADRESSE }] }).mockRejectedValueOnce(doublonAcronyme())
    const res = await appel(hopitaux, { method: 'PUT', route: '2', token: tokenAdmin, body: { ...HOPITAL, acronyme: 'CHUL' } })

    expect(res.statusCode).toBe(409)
    expect(res.body.message).toBe("Un hôpital avec l'acronyme « CHUL » existe déjà")
  })

  it('POST admin avec une violation d’unicité sur une autre contrainte → 500', async () => {
    query.mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_pkey' }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body: HOPITAL })

    expect(res.statusCode).toBe(500)
    expect(res.body.message).toBe('Une erreur interne est survenue.')
  })

  it('DELETE hors de la route image → 405', async () => {
    const res = await appel(hopitaux, { method: 'DELETE', route: '1', token: tokenAdmin })
    expect(res.statusCode).toBe(405)
    expect(query).not.toHaveBeenCalled()
  })

  it('autorise DELETE dans les en-têtes CORS', async () => {
    const res = await appel(hopitaux, { method: 'OPTIONS' })
    expect(res.headers['Access-Control-Allow-Methods']).toContain('DELETE')
  })
})

describe('api/etages', () => {
  it('GET ?nom= renvoie les étages avec leurs pins', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 1, niveau: 0 }, { id: 2, niveau: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: 10, etage_id: 2 }] })
    const res = await appel(etages, { query: { nom: 'CHUL' } })
    expect(res.statusCode).toBe(200)
    expect(res.body[0].pins).toEqual([])
    expect(res.body[1].pins).toEqual([{ id: 10, etage_id: 2 }])
  })

  it('GET ?hopital_id= filtre par id d’hôpital avec un paramètre', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 1, niveau: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
    const res = await appel(etages, { query: { hopital_id: '4', nom: 'CHUL' } })

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual([{ id: 1, niveau: 0, pins: [] }])
    expect(query.mock.calls[0][1]).toEqual([4, false])
  })

  it.each([
    ['?nom=', { nom: 'CHUL' }, /AND etage\.actif AND hopital\.actif/],
    ['?hopital_id=', { hopital_id: '4' }, /AND \(\$2 OR \(etage\.actif AND hopital\.actif\)\)/],
  ])('GET %s exclut les étages inactifs du public', async (_cas, q, filtre) => {
    query.mockResolvedValueOnce({ rows: [] })
    await appel(etages, { query: q })
    expect(query.mock.calls[0][0]).toMatch(filtre)
  })

  it.each([
    ['admin', tokenAdmin, 200],
    ['sans jeton', undefined, 401],
    ['non admin', tokenUser, 403],
  ])('GET ?hopital_id=&tous=true (%s)', async (_cas, token, status) => {
    const inactif = { id: 3, actif: false, acronyme: 'CHUL', hopital_nom: 'Hôpital', ...ADRESSE }
    query.mockResolvedValueOnce({ rows: [inactif] }).mockResolvedValueOnce({ rows: [] })
    const res = await appel(etages, { query: { hopital_id: '4', tous: 'true' }, token })
    expect(res.statusCode).toBe(status)
    if (status !== 200) return expect(query).not.toHaveBeenCalled()
    expect(query.mock.calls[0][1]).toEqual([4, true])
    expect(query.mock.calls[0][0]).toMatch(/hopital\.adresse[\s\S]*JOIN hopital/)
    expect(res.body).toEqual([{ ...inactif, pins: [] }])
  })

  it.each([
    ['sans jeton', undefined, { actif: false }, 401],
    ['non admin', tokenUser, { actif: false }, 403],
    ['sans booléen', tokenAdmin, { actif: 'false' }, 400],
  ])('PATCH /:id/actif refuse la requête %s', async (_cas, token, body, status) => {
    const res = await appel(etages, { method: 'PATCH', route: '5/actif', token, body })
    expect(res.statusCode).toBe(status)
    expect(query).not.toHaveBeenCalled()
  })

  it('PATCH /:id/actif d’un étage inexistant → 404', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(etages, { method: 'PATCH', route: '99/actif', token: tokenAdmin, body: { actif: true } })
    expect(res.statusCode).toBe(404)
  })

  it.each([false, true])('PATCH /:id/actif enregistre actif = %s sans DELETE', async (actif) => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, actif, image_public_id: 'etages/plan' }] })
    const res = await appel(etages, { method: 'PATCH', route: '5/actif', token: tokenAdmin, body: { actif } })
    expect(res.statusCode).toBe(200)
    expect(res.body.actif).toBe(actif)
    expect(query).toHaveBeenCalledTimes(1)
    expect(query.mock.calls[0]).toEqual(['UPDATE etage SET actif = $1 WHERE id = $2 RETURNING *', [actif, 5]])
  })

  it('DELETE /:id n’est plus accepté', async () => {
    const res = await appel(etages, { method: 'DELETE', route: '5', token: tokenAdmin })
    expect(res.statusCode).toBe(405)
    expect(query).not.toHaveBeenCalled()
  })

  it.each(['abc', '0', '-2', '1.5', '', '3000000000', ['1', '2']])('GET ?hopital_id=%s → 400 sans requête', async (hopitalId) => {
    const res = await appel(etages, { query: { hopital_id: hopitalId } })

    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe("Veuillez fournir un id d'hôpital entier positif valide")
    expect(query).not.toHaveBeenCalled()
  })

})

describe('api/emplacements GET et hôpitaux inactifs', () => {
  it.each([
    ['public', {}, undefined, 200, [false]],
    ['admin avec tous=true', { tous: 'true' }, tokenAdmin, 200, [true]],
    ['tous=true non admin', { tous: 'true' }, tokenUser, 403, undefined],
  ])('%s', async (_cas, q, token, status, params) => {
    query.mockResolvedValue({ rows: [] })
    const res = await appel(emplacements, { query: q, token })
    expect(res.statusCode).toBe(status)
    expect(query.mock.calls[0]?.[1]).toEqual(params)
    if (params) expect(query.mock.calls[0][0]).toMatch(/hopital\.actif IS NOT FALSE AND emplacement\.actif/)
  })

  it.each([
    ['cache au public', {}, undefined, 404],
    ['montre à un admin', { tous: 'true' }, tokenAdmin, 200],
    ['refuse tous=true à un utilisateur', { tous: 'true' }, tokenUser, 403],
  ])('GET /:id d’un emplacement inactif : %s', async (_cas, q, token, status) => {
    query.mockResolvedValue({ rows: [{ id: 5, actif: false }] })
    const res = await appel(emplacementParId, { query: { ...q, id: '5' }, token })
    expect(res.statusCode).toBe(status)
  })

  it.each([
    ['public', {}, undefined, [2, false]],
    ['admin avec tous=true', { tous: 'true' }, tokenAdmin, [2, true]],
  ])('GET /hopitaux/:id/emplacements filtre les emplacements inactifs : %s', async (_cas, q, token, params) => {
    query.mockResolvedValueOnce({ rows: [{ id: 2, actif: true }] }).mockResolvedValueOnce({ rows: [] })
    await appel(hopitaux, { route: '2/emplacements', query: q, token })
    expect(query.mock.calls[1][0]).toContain('($2 OR emplacement.actif)')
    expect(query.mock.calls[1][1]).toEqual(params)
  })

  it('GET /etages ne renvoie pas les pins des emplacements inactifs', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1, niveau: 0 }] }).mockResolvedValueOnce({ rows: [] })
    await appel(etages, { query: { hopital_id: '4' } })
    expect(query.mock.calls[1][0]).toContain('AND e.actif')
  })
})

describe('api/emplacements (écritures protégées)', () => {
  const VALIDE = { composante_id: 1, fl_id: 6, ff_id: 8 }

  it.each([
    ['sans composante_id (PUT partiel)', { superficie: 10 }],
    ['fl_id non entier', { ...VALIDE, fl_id: 'abc' }],
    ['superficie négative', { ...VALIDE, superficie: -1 }],
    ['valeur_toponymique décimale', { ...VALIDE, valeur_toponymique: 1.5 }],
    ['texte trop long', { ...VALIDE, statut: 'x'.repeat(51) }],
  ])('POST et PUT refusent %s (400) sans requête', async (_cas, body) => {
    const creation = await appel(emplacements, { method: 'POST', token: tokenAdmin, body })
    const modification = await appel(emplacementParId, { method: 'PUT', query: { id: '5' }, token: tokenAdmin, body })
    expect([creation.statusCode, modification.statusCode]).toEqual([400, 400])
    expect(query).not.toHaveBeenCalled()
  })

  it.each(['GET', 'PUT', 'PATCH'])('%s /emplacements/abc → 400 sans requête', async (method) => {
    const res = await appel(emplacementParId, { method, query: { id: 'abc' }, token: tokenAdmin, body: VALIDE })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('une erreur de BD renvoie 500 sans détail interne', async () => {
    query.mockRejectedValueOnce(new Error('secret interne'))
    const res = await appel(emplacementParId, { method: 'PUT', query: { id: '5' }, token: tokenAdmin, body: VALIDE })
    expect(res.statusCode).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('secret interne')
  })

  it('POST par un admin → 201 avec les valeurs calculées, sans écrire les champs calculés', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 42 }] })
      .mockResolvedValueOnce({ rows: [{ id: 42, superficie_ajuste: 875, poid_relatif: 0.2253 }] })
    const res = await appel(emplacements, {
      method: 'POST',
      token: tokenAdmin,
      body: { composante_id: 1, superficie: 250, fl_id: 6, ff_id: 8, superficie_ajuste: 1, poid_relatif: 99 },
    })

    expect(res.statusCode).toBe(201)
    expect(res.body.data.emplacement).toMatchObject({ id: 42, superficie_ajuste: 875, poid_relatif: 0.2253 })
    const [insert, valeurs] = query.mock.calls[0]
    expect(insert).not.toMatch(/superficie_ajuste|poid_relatif/)
    expect(valeurs).toHaveLength(13)
    expect(valeurs).not.toContain(99)
  })

})

describe('PATCH /api/emplacements/:id/actif', () => {
  const patch = (token, body, id = '5', route = 'actif') =>
    appel(emplacementParId, { method: 'PATCH', route, query: { id }, token, body })

  it.each([
    ['sans jeton', undefined, { actif: false }, 401],
    ['par un utilisateur', tokenUser, { actif: false }, 403],
    ['sans booléen', tokenAdmin, { actif: 'false' }, 400],
  ])('refuse la requête %s sans requête SQL', async (_cas, token, body, status) => {
    const res = await patch(token, body)
    expect(res.statusCode).toBe(status)
    expect(query).not.toHaveBeenCalled()
  })

  it('404 si l’emplacement n’existe pas', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] })
    const res = await patch(tokenAdmin, { actif: true }, '99')
    expect(res.statusCode).toBe(404)
  })

  it('409 pour réactiver un emplacement dont l’hôpital est désactivé', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: 5, actif: false }] })
    const res = await patch(tokenAdmin, { actif: true })
    expect(res.statusCode).toBe(409)
    expect(res.body.message).toContain("Réactivez d'abord l'hôpital.")
    expect(query.mock.calls[0][0]).toMatch(/NOT \$1 OR EXISTS \(SELECT 1 FROM hopital WHERE id = emplacement\.composante_id AND actif\)/)
  })

  it('404 hors de la route actif', async () => {
    const res = await patch(tokenAdmin, { actif: true }, '5', 'image')
    expect(res.statusCode).toBe(404)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([false, true])('enregistre actif = %s sans supprimer la ligne', async (actif) => {
    query.mockResolvedValueOnce({ rows: [{ id: 5 }] }).mockResolvedValueOnce({ rows: [{ id: 5, actif }] })
    const res = await patch(tokenAdmin, { actif })

    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[0][1]).toEqual([actif, 5])
    expect(query.mock.calls.some(([sql]) => /DELETE/i.test(sql))).toBe(false)
    expect(res.body.data.emplacement.actif).toBe(actif)
  })

  it('DELETE n’est plus accepté (405)', async () => {
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })
    expect(res.statusCode).toBe(405)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('GET /api/emplacements/facteurs', () => {
  it('renvoie FL, FF et le total des superficies ajustées (admin)', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 6, fl: 1.75, type_lieu: 'Hall' }] })
      .mockResolvedValueOnce({ rows: [{ id: 8, ff: 2, nbr_personnes: 2700 }] })
      .mockResolvedValueOnce({ rows: [{ total: '3883.75' }] })
    const res = await appel(facteurs, { token: tokenAdmin })

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({
      fl: [{ id: 6, fl: 1.75, type_lieu: 'Hall' }],
      ff: [{ id: 8, ff: 2, nbr_personnes: 2700 }],
      totalSuperficieAjustee: 3883.75,
    })
  })
})

describe('POST /api/auth/change-password', () => {
  const tokenMdpTemporaire = jwt.sign({ id: 7, role: 'user', doit_changer_mdp: true }, SECRET)

  it('un jeton à mot de passe temporaire est refusé ailleurs (403)', async () => {
    const res = await appel(reservations, { route: 'me', token: tokenMdpTemporaire })
    expect(res.statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it('accepte le jeton temporaire et renvoie un jeton sans le drapeau', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 7, password_hash: 'x', doit_changer_mdp: true }] })
      .mockResolvedValueOnce({ rows: [{ id: 7, role: 'user', doit_changer_mdp: false }] })
    const res = await changer({ newPassword: 'nouveauMdp1' }, tokenMdpTemporaire)
    expect(res.statusCode).toBe(200)
    expect(jwt.verify(res.body.data.token, SECRET)).toMatchObject({ id: 7, doit_changer_mdp: false })
  })

  const HASH_ACTUEL = bcrypt.hashSync('ancienMdp1', 4)
  const changer = (body, token = tokenUser) => appel(utilisateurs, { method: 'POST', route: 'change-password', token, body })

  it('refuse sans jeton (401)', async () => {
    const res = await appel(utilisateurs, { method: 'POST', route: 'change-password', body: { newPassword: 'nouveauMdp1' } })
    expect(res.statusCode).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['nouveau mot de passe trop court', { currentPassword: 'ancienMdp1', newPassword: 'court' }],
    ['confirmation différente', { currentPassword: 'ancienMdp1', newPassword: 'nouveauMdp1', confirmPassword: 'autreMdp1' }],
  ])('refuse %s (400) sans lire la BD', async (_cas, body) => {
    const res = await changer(body)
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('renvoie 404 si l’utilisateur du jeton n’existe plus', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await changer({ currentPassword: 'ancienMdp1', newPassword: 'nouveauMdp1' })
    expect(res.statusCode).toBe(404)
  })

  it.each([
    ['mot de passe actuel absent', undefined, 400],
    ['mot de passe actuel incorrect', 'mauvaisMdp1', 401],
  ])('refuse un %s sans rien écrire', async (_cas, currentPassword, statut) => {
    query.mockResolvedValueOnce({ rows: [{ id: 7, password_hash: HASH_ACTUEL, doit_changer_mdp: false }] })
    const res = await changer({ currentPassword, newPassword: 'nouveauMdp1' })
    expect(res.statusCode).toBe(statut)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('refuse un nouveau mot de passe identique à l’actuel (400)', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 7, password_hash: HASH_ACTUEL, doit_changer_mdp: false }] })
    const res = await changer({ currentPassword: 'ancienMdp1', newPassword: 'ancienMdp1' })
    expect(res.statusCode).toBe(400)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('enregistre un hachage bcrypt de coût 12 pour l’utilisateur du jeton', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 7, password_hash: HASH_ACTUEL, doit_changer_mdp: false }] })
      .mockResolvedValueOnce({ rows: [{ id: 7, email: 'a@b.c', role: 'user', doit_changer_mdp: false }] })
    const res = await changer({ currentPassword: 'ancienMdp1', newPassword: 'nouveauMdp1', confirmPassword: 'nouveauMdp1' })

    expect(res.statusCode).toBe(200)
    expect(res.body.data.utilisateur.doit_changer_mdp).toBe(false)
    const [hash, id] = query.mock.calls[1][1]
    expect(id).toBe(7)
    expect(hash).toMatch(/^\$2[aby]\$12\$/)
    expect(await bcrypt.compare('nouveauMdp1', hash)).toBe(true)
  })

  it('n’exige pas le mot de passe actuel après une réinitialisation', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 7, password_hash: HASH_ACTUEL, doit_changer_mdp: true }] })
      .mockResolvedValueOnce({ rows: [{ id: 7, doit_changer_mdp: false }] })
    const res = await changer({ newPassword: 'nouveauMdp1' })
    expect(res.statusCode).toBe(200)
  })
})

describe('/api/auth/users (admin)', () => {
  it.each([
    ['GET', undefined],
    ['POST', undefined],
    ['PUT', '5'],
    ['PATCH', '5/actif'],
    ['PATCH', '5/role'],
    ['POST', '5/reset-password'],
  ])('%s refuse sans jeton (401) et un non-admin (403)', async (method, route) => {
    expect((await appel(utilisateurs, { method, route })).statusCode).toBe(401)
    expect((await appel(utilisateurs, { method, route, token: tokenUser })).statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it('GET liste les utilisateurs', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1, email: 'a@b.c', role: 'admin' }] })
    const res = await appel(utilisateurs, { token: tokenAdmin })
    expect(res.statusCode).toBe(200)
    expect(res.body.data.users).toEqual([{ id: 1, email: 'a@b.c', role: 'admin' }])
  })

  it('PUT /:id enregistre les champs nettoyés', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, prenom: 'Ana', nom: 'Roy', email: 'ana@b.c' }] })
    const res = await appel(utilisateurs, {
      method: 'PUT',
      route: '5',
      token: tokenAdmin,
      body: { prenom: ' Ana ', nom: 'Roy ', email: ' ana@b.c' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.body.data.utilisateur.id).toBe(5)
    expect(query.mock.calls[0][1]).toEqual(['Roy', 'Ana', 'ana@b.c', 5])
  })

  it.each([
    ['un id invalide', 'abc', { prenom: 'A', nom: 'B', email: 'c@d.e' }, 400],
    ['un champ vide', '5', { prenom: ' ', nom: 'B', email: 'c@d.e' }, 400],
    ['un corps absent', '5', undefined, 400],
    ['son propre compte', '1', { prenom: 'A', nom: 'B', email: 'c@d.e' }, 403],
  ])('PUT refuse %s sans écrire', async (_cas, route, body, statut) => {
    const res = await appel(utilisateurs, { method: 'PUT', route, token: tokenAdmin, body })
    expect(res.statusCode).toBe(statut)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['utilisateur introuvable', () => query.mockResolvedValueOnce({ rows: [] }), 404],
    ['courriel déjà utilisé', () => query.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' })), 409],
  ])('PUT renvoie l’erreur métier : %s', async (_cas, preparer, statut) => {
    preparer()
    const res = await appel(utilisateurs, {
      method: 'PUT',
      route: '5',
      token: tokenAdmin,
      body: { prenom: 'A', nom: 'B', email: 'c@d.e' },
    })
    expect(res.statusCode).toBe(statut)
  })

  it('POST /:id/reset-password enregistre le hachage du mot de passe temporaire renvoyé', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, doit_changer_mdp: true }] })
    const res = await appel(utilisateurs, { method: 'POST', route: '5/reset-password', token: tokenAdmin })

    expect(res.statusCode).toBe(200)
    const { motDePasseTemporaire, utilisateur } = res.body.data
    expect(utilisateur.doit_changer_mdp).toBe(true)
    expect(motDePasseTemporaire).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/)
    const [hash, id] = query.mock.calls[0][1]
    expect(id).toBe(5)
    expect(hash).toMatch(/^\$2[aby]\$12\$/)
    expect(await bcrypt.compare(motDePasseTemporaire, hash)).toBe(true)
  })

  it.each([
    ['utilisateur introuvable', '5', 404],
    ['son propre compte', '1', 403],
  ])('POST reset-password refuse : %s', async (_cas, id, statut) => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(utilisateurs, { method: 'POST', route: `${id}/reset-password`, token: tokenAdmin })
    expect(res.statusCode).toBe(statut)
  })

  it.each([
    ['POST', '5/role', 405],
    ['DELETE', undefined, 405],
    ['DELETE', '5', 405],
    ['PATCH', '5', 405],
    ['GET', '5/inconnu', 404],
    ['GET', '5/role/plus', 404],
  ])('%s %s refuse une route ou une méthode inconnue', async (method, route, statut) => {
    const res = await appel(utilisateurs, { method, route, token: tokenAdmin })
    expect(res.statusCode).toBe(statut)
    expect(query).not.toHaveBeenCalled()
  })

  it('autorise PATCH dans les en-têtes CORS', async () => {
    const res = await appel(utilisateurs, { method: 'OPTIONS' })
    expect(res.headers['Access-Control-Allow-Methods']).toContain('PATCH')
  })
})

describe('POST /api/auth/users (invitation)', () => {
  const INVITATION = { prenom: ' Ana ', nom: 'Roy', email: ' Ana@B.ca ', role: 'admin' }
  const inviter = (body = INVITATION) => appel(utilisateurs, { method: 'POST', token: tokenAdmin, body })

  it('crée le compte avec le hachage du mot de passe temporaire renvoyé', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 9, role: 'admin', actif: true, doit_changer_mdp: true }] })
    const res = await inviter()

    expect(res.statusCode).toBe(201)
    const { motDePasseTemporaire, utilisateur } = res.body.data
    expect(utilisateur.doit_changer_mdp).toBe(true)
    expect(motDePasseTemporaire).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/)
    const [nom, prenom, email, hash, role] = query.mock.calls[1][1]
    expect([nom, prenom, email, role]).toEqual(['Roy', 'Ana', 'ana@b.ca', 'admin'])
    expect(hash).toMatch(/^\$2[aby]\$12\$/)
    expect(await bcrypt.compare(motDePasseTemporaire, hash)).toBe(true)
  })

  it.each([
    ['un prénom vide', { prenom: ' ' }],
    ['un nom trop long', { nom: 'A'.repeat(101) }],
    ['un courriel invalide', { email: 'invalide' }],
    ['un rôle inconnu', { role: 'root' }],
    ['un rôle absent', { role: undefined }],
  ])('refuse %s (400) sans lire la BD', async (_cas, changement) => {
    const res = await inviter({ ...INVITATION, ...changement })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['courriel déjà en base', () => query.mockResolvedValueOnce({ rows: [{ id: 3 }] })],
    ['doublon signalé par PostgreSQL', () => query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' }))],
  ])('renvoie 409 : %s', async (_cas, preparer) => {
    preparer()
    expect((await inviter()).statusCode).toBe(409)
  })
})

describe.each([
  ['PATCH', '5/role', { role: 'user' }],
  ['PATCH', '5/actif', { actif: false }],
])('%s /api/auth/users/%s', (method, route, body) => {
  const agir = (r = route, b = body) => appel(utilisateurs, { method, route: r, token: tokenAdmin, body: b })

  it('renvoie l’utilisateur modifié', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, role: 'user', actif: !route.endsWith('actif') }] })
    const res = await agir()
    expect(res.statusCode).toBe(200)
    expect(res.body.data.utilisateur.id).toBe(5)
    expect(query.mock.calls[0][1][0]).toBe(5)
  })

  it('refuse d’agir sur son propre compte (403)', async () => {
    const res = await agir(route.replace('5', '1'))
    expect(res.statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['l’utilisateur est introuvable', [], 404],
    ['il retirerait le dernier administrateur actif', [{ '?column?': 1 }], 409],
  ])('renvoie une erreur quand %s', async (_cas, existant, statut) => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: existant })
    const res = await agir()
    expect(res.statusCode).toBe(statut)
    expect(query.mock.calls[1][1]).toEqual([5])
  })
})

describe('PATCH /api/auth/users/:id/role', () => {
  it.each([['inconnu', 'root'], ['absent', undefined]])('refuse un rôle %s (400) sans écrire', async (_cas, role) => {
    const res = await appel(utilisateurs, { method: 'PATCH', route: '5/role', token: tokenAdmin, body: { role } })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('PATCH /api/auth/users/:id/actif', () => {
  const changerActif = (actif) => appel(utilisateurs, { method: 'PATCH', route: '5/actif', token: tokenAdmin, body: { actif } })
  const requete = () => query.mock.calls[0][0].replace(/\s+/g, ' ')

  it.each([
    [false, 'Compte désactivé avec succès'],
    [true, 'Compte réactivé avec succès'],
  ])('enregistre actif = %s et les réservations en une seule requête', async (actif, message) => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, actif }] })
    const res = await changerActif(actif)

    expect(res.statusCode).toBe(200)
    expect(res.body.message).toBe(message)
    expect(query).toHaveBeenCalledOnce()
    expect(query.mock.calls[0][1]).toEqual([5, actif])
  })

  it('annule seulement les réservations pending et confirmed non terminées d’un compte désactivé', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, actif: false }] })
    await changerActif(false)

    expect(requete()).toMatch(
      /UPDATE reservation SET statut = 'cancelled' WHERE utilisateur_id = \(SELECT id FROM utilisateur_modifie WHERE NOT actif\) AND statut IN \('pending', 'confirmed'\) AND date_fin >= CURRENT_DATE/,
    )
  })

  it('ne garde le dernier administrateur actif que pour une désactivation', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, actif: true }] })
    await changerActif(true)

    expect(requete()).toMatch(/WHERE id = \$1 AND \(\$2::boolean OR \( role <> 'admin' OR NOT actif OR EXISTS/)
  })

  it.each([['une chaîne', 'false'], ['une valeur absente', undefined]])('refuse %s (400) sans écrire', async (_cas, actif) => {
    const res = await changerActif(actif)
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('POST /api/auth/login', () => {
  const HASH = bcrypt.hashSync('motDePasse1', 4)
  const connecter = () => appel(connexion, { method: 'POST', body: { email: 'a@b.c', password: 'motDePasse1' } })

  it('connecte un compte actif', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, role: 'user', actif: true, password_hash: HASH }] })
    const res = await connecter()
    expect(res.statusCode).toBe(200)
    expect(res.body.data.token).toBeTruthy()
  })

  it('met doit_changer_mdp dans le jeton', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, role: 'user', actif: true, password_hash: HASH, doit_changer_mdp: true }] })
    const res = await connecter()
    expect(jwt.verify(res.body.data.token, SECRET).doit_changer_mdp).toBe(true)
  })

  it('refuse un compte désactivé avec le même message qu’un mauvais mot de passe (401)', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5, role: 'user', actif: false, password_hash: HASH }] })
    const res = await connecter()
    expect(res.statusCode).toBe(401)
    expect(res.body.erreur).toBe('Identifiants invalides')
    expect(res.body.data).toBeUndefined()
  })
})
