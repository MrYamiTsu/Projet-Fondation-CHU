import { describe, it, expect, vi, beforeEach } from 'vitest'
import jwt from 'jsonwebtoken'

const query = vi.fn()
const release = vi.fn()
vi.mock('../api/_db.js', () => ({
  default: {
    query: (...args) => query(...args),
    connect: async () => ({ query: (...args) => query(...args), release }),
  },
}))

const geocoderAdresse = vi.fn()
vi.mock('../api/_geocodage.js', () => ({
  geocoderAdresse: (...args) => geocoderAdresse(...args),
}))

const { default: reservations } = await import('../api/reservations.js')
const { default: hopitaux } = await import('../api/hopitaux.js')
const { default: etages } = await import('../api/etages.js')
const { default: emplacements } = await import('../api/emplacements/index.js')
const { default: emplacementParId } = await import('../api/emplacements/[id].js')
const { default: facteurs } = await import('../api/emplacements/facteurs.js')

const SECRET = 'fondation_chu_secret_jwt_key_2026_super_secure'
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

const POSITION = { adresseTrouvee: '1, Rue A, Québec, Canada', latitude: 46.8, longitude: -71.2 }
const ADRESSE = { adresse: '1 rue A', ville: 'Québec', province: 'QC', code_postal: null }
const VALEURS_ADRESSE = ['1 rue A', 'Québec', 'QC', null]

beforeEach(() => {
  query.mockReset()
  geocoderAdresse.mockReset()
  geocoderAdresse.mockResolvedValue(POSITION)
  delete process.env.JWT_SECRET
})

describe('api/reservations', () => {
  it('GET /me renvoie les réservations de l’utilisateur connecté au format JSON attendu', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, statut: 'pending' }] })
    const res = await appel(reservations, { route: 'me', token: tokenUser })

    expect(res.statusCode).toBe(200)
    expect(res.body.data.reservations).toEqual([{ id: 3, statut: 'pending' }])
    expect(query.mock.calls[0][1]).toEqual([7])
  })

  it('GET /me sans jeton → 401', async () => {
    const res = await appel(reservations, { route: 'me' })
    expect(res.statusCode).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })

  it('GET / réservé aux admins → 403 pour un utilisateur', async () => {
    const res = await appel(reservations, { token: tokenUser })
    expect(res.statusCode).toBe(403)
  })

  it('POST / crée une réservation (201)', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 9, statut: 'pending' }] })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-02-01' },
    })
    expect(res.statusCode).toBe(201)
    expect(res.body.data.reservation.id).toBe(9)
  })

  it('POST / refuse un chevauchement (409)', async () => {
    query.mockResolvedValueOnce({
      rows: [{ id: 1, statut: 'confirmed', date_debut: '2027-01-10', date_fin: '2027-01-20' }],
    })
    const res = await appel(reservations, {
      method: 'POST',
      token: tokenUser,
      body: { emplacementId: 4, dateDebut: '2027-01-01', dateFin: '2027-02-01' },
    })
    expect(res.statusCode).toBe(409)
  })

  it('PUT /me/:id modifie une réservation en attente', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 5, utilisateur_id: 7, statut: 'pending', emplacement_id: 4 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 5, date_debut: '2027-03-01' }] })
    const res = await appel(reservations, {
      method: 'PUT',
      route: 'me/5',
      token: tokenUser,
      body: { dateDebut: '2027-03-01', dateFin: '2027-03-10' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.body.data.reservation.id).toBe(5)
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
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 5, statut: 'confirmed' }] })
    const res = await appel(reservations, { method: 'PATCH', route: '5/confirm', token: tokenAdmin })
    expect(res.statusCode).toBe(200)
    expect(res.body.data.reservation.statut).toBe('confirmed')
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
    expect(query.mock.calls[1][0]).toContain('AS poid_relatif')
    expect(query.mock.calls[1][0]).toContain('WHERE emplacement.composante_id = $1')
    expect(query.mock.calls[1][1]).toEqual([2])
  })

  it('GET /:id/emplacements d’un hôpital inexistant → 404', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(hopitaux, { route: '99/emplacements' })
    expect(res.statusCode).toBe(404)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('GET /abc/emplacements → 400 sans requête', async () => {
    const res = await appel(hopitaux, { route: 'abc/emplacements' })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('POST sans jeton → 401', async () => {
    const res = await appel(hopitaux, { method: 'POST', body: { acronyme: 'HX', nom: 'Hôpital X' } })
    expect(res.statusCode).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })

  it('POST par un utilisateur non admin → 403', async () => {
    const res = await appel(hopitaux, { method: 'POST', token: tokenUser, body: { acronyme: 'HX', nom: 'Hôpital X' } })
    expect(res.statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['champs manquants', {}],
    ['acronyme trop long', { acronyme: 'A'.repeat(51), nom: 'Hôpital X' }],
    ['nom trop long', { acronyme: 'HX', nom: 'N'.repeat(256), ...ADRESSE }],
    ['adresse absente', { acronyme: 'HX', nom: 'Hôpital X' }],
    ['adresse vide', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, adresse: '  ' }],
    ['adresse trop longue', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, adresse: 'A'.repeat(256) }],
    ['ville absente', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, ville: undefined }],
    ['province inconnue', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, province: 'XX' }],
    ['code postal mal formé', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, code_postal: 'G1V-4G2' }],
    ['une seule coordonnée', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, latitude: '46,8' }],
    ['longitude hors limites', { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, latitude: 0, longitude: 181 }],
  ])('POST admin avec %s → 400 sans géocodage ni écriture', async (_cas, body) => {
    const res = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body })
    expect(res.statusCode).toBe(400)
    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query).not.toHaveBeenCalled()
  })

  it('POST admin → 201 avec des valeurs nettoyées et les coordonnées trouvées', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 7, acronyme: 'HX', nom: 'Hôpital X' }] })
    const res = await appel(hopitaux, {
      method: 'POST',
      token: tokenAdmin,
      body: { acronyme: ' HX ', nom: ' Hôpital X ', adresse: ' 1 rue A ', ville: ' Québec ', province: 'qc', code_postal: 'g1v4g2' },
    })

    const adresse = { ...ADRESSE, code_postal: 'G1V 4G2' }
    expect(res.statusCode).toBe(201)
    expect(res.body.data.hopital.id).toBe(7)
    expect(geocoderAdresse).toHaveBeenCalledWith(adresse)
    expect(query.mock.calls[0][0]).toContain(
      'INSERT INTO hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude)',
    )
    expect(query.mock.calls[0][1]).toEqual(['HX', 'Hôpital X', '1 rue A', 'Québec', 'QC', 'G1V 4G2', 46.8, -71.2])
  })

  it('POST admin avec des coordonnées saisies → 201 sans géocodage', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 8 }] })
    const res = await appel(hopitaux, {
      method: 'POST',
      token: tokenAdmin,
      body: { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, latitude: '46,7725', longitude: -71.2785 },
    })

    expect(res.statusCode).toBe(201)
    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query.mock.calls[0][1]).toEqual(['HX', 'Hôpital X', ...VALEURS_ADRESSE, 46.7725, -71.2785])
  })

  it('POST admin avec le géocodage indisponible → 503 avec un message clair, sans écriture', async () => {
    geocoderAdresse.mockRejectedValue(
      Object.assign(new Error('Le service de localisation ne répond pas.'), { status: 503, expose: true }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body: { acronyme: 'HX', nom: 'X', ...ADRESSE } })

    expect(res.statusCode).toBe(503)
    expect(res.body.message).toBe('Le service de localisation ne répond pas.')
    expect(query).not.toHaveBeenCalled()
  })

  it('POST /geocodage admin → 200 avec la position trouvée', async () => {
    const res = await appel(hopitaux, { method: 'POST', route: 'geocodage', token: tokenAdmin, body: { ...ADRESSE, ville: ' Québec ' } })

    expect(res.statusCode).toBe(200)
    expect(res.body.data).toEqual({ localisation: POSITION })
    expect(geocoderAdresse).toHaveBeenCalledWith(ADRESSE)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['sans jeton', undefined, 401],
    ['par un utilisateur non admin', tokenUser, 403],
  ])('POST /geocodage %s → %i sans géocodage', async (_cas, token, statut) => {
    const res = await appel(hopitaux, { method: 'POST', route: 'geocodage', token, body: ADRESSE })

    expect(res.statusCode).toBe(statut)
    expect(geocoderAdresse).not.toHaveBeenCalled()
  })

  it('POST sur une sous-route inconnue → 404', async () => {
    const res = await appel(hopitaux, { method: 'POST', route: 'autre', token: tokenAdmin, body: {} })
    expect(res.statusCode).toBe(404)
  })

  it('PUT sans jeton → 401', async () => {
    const res = await appel(hopitaux, { method: 'PUT', route: '1', body: { acronyme: 'HX', nom: 'Hôpital X' } })
    expect(res.statusCode).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })

  it('PUT par un utilisateur non admin → 403', async () => {
    const res = await appel(hopitaux, { method: 'PUT', route: '1', token: tokenUser, body: { acronyme: 'HX', nom: 'Hôpital X' } })
    expect(res.statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['un id invalide', 'abc', { acronyme: 'HX', nom: 'Hôpital X' }],
    ['des champs manquants', '1', { acronyme: 'HX' }],
    ['un nom trop long', '1', { acronyme: 'HX', nom: 'N'.repeat(256) }],
  ])('PUT admin avec %s → 400 sans écriture', async (_cas, route, body) => {
    const res = await appel(hopitaux, { method: 'PUT', route, token: tokenAdmin, body })
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('PUT admin d’un hôpital inexistant → 404 sans géocodage', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appel(hopitaux, {
      method: 'PUT',
      route: '99',
      token: tokenAdmin,
      body: { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE },
    })
    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBe('Hôpital introuvable')
    expect(geocoderAdresse).not.toHaveBeenCalled()
  })

  const HOPITAL_ACTUEL = { id: 3, acronyme: 'HX', nom: 'X', ...ADRESSE, latitude: 46.81, longitude: -71.21 }

  it('PUT admin sans adresse → 200 en gardant l’adresse et les coordonnées actuelles', async () => {
    query
      .mockResolvedValueOnce({ rows: [HOPITAL_ACTUEL] })
      .mockResolvedValueOnce({ rows: [{ id: 3, acronyme: 'HX', nom: 'Hôpital X' }] })
    const res = await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { acronyme: ' HX ', nom: ' Hôpital X ' } })

    expect(res.statusCode).toBe(200)
    expect(res.body.data).toEqual({ hopital: { id: 3, acronyme: 'HX', nom: 'Hôpital X' } })
    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query.mock.calls[1][1]).toEqual(['HX', 'Hôpital X', ...VALEURS_ADRESSE, 46.81, -71.21, 3])
  })

  it('PUT admin avec la même adresse → pas de regéocodage', async () => {
    query.mockResolvedValueOnce({ rows: [HOPITAL_ACTUEL] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { acronyme: 'HX', nom: 'Y', ...ADRESSE, adresse: ' 1 rue A ', code_postal: '' } })

    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query.mock.calls[1][1]).toEqual(['HX', 'Y', ...VALEURS_ADRESSE, 46.81, -71.21, 3])
  })

  it.each([
    ['sans adresse envoyée', {}],
    ['avec la même adresse', ADRESSE],
  ])('PUT admin %s d’un hôpital encore sans coordonnées → géocodage de l’adresse existante', async (_cas, adresse) => {
    query
      .mockResolvedValueOnce({ rows: [{ ...HOPITAL_ACTUEL, latitude: null, longitude: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { acronyme: 'HX', nom: 'X', ...adresse } })

    expect(geocoderAdresse).toHaveBeenCalledWith(ADRESSE)
    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', ...VALEURS_ADRESSE, 46.8, -71.2, 3])
  })

  it('PUT admin d’un hôpital sans adresse ni coordonnées, sans adresse envoyée → rien à géocoder', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, adresse: null, latitude: null, longitude: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { acronyme: 'HX', nom: 'X' } })

    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', null, null, null, null, null, null, 3])
  })

  it('PUT admin avec une nouvelle adresse → regéocodage et nouvelles coordonnées', async () => {
    query.mockResolvedValueOnce({ rows: [HOPITAL_ACTUEL] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { acronyme: 'HX', nom: 'X', adresse: '2 rue B' } })

    expect(geocoderAdresse).toHaveBeenCalledWith({ ...ADRESSE, adresse: '2 rue B' })
    expect(query.mock.calls[1][0]).toContain('code_postal = $6')
    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', '2 rue B', 'Québec', 'QC', null, 46.8, -71.2, 3])
  })

  it('PUT admin avec des coordonnées saisies → utilisées sans regéocodage, même si l’adresse change', async () => {
    query.mockResolvedValueOnce({ rows: [HOPITAL_ACTUEL] }).mockResolvedValueOnce({ rows: [{ id: 3 }] })
    await appel(hopitaux, {
      method: 'PUT',
      route: '3',
      token: tokenAdmin,
      body: { acronyme: 'HX', nom: 'X', ville: 'Lévis', latitude: '46,7', longitude: '-71,1' },
    })

    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', '1 rue A', 'Lévis', 'QC', null, 46.7, -71.1, 3])
  })

  it('PUT admin d’une ligne sans colonnes ville, province ni code postal → aucune erreur sans adresse envoyée', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, adresse: '1 rue A, Québec', latitude: 46.81, longitude: -71.21 }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
    const res = await appel(hopitaux, { method: 'PUT', route: '3', token: tokenAdmin, body: { acronyme: 'HX', nom: 'X' } })

    expect(res.statusCode).toBe(200)
    expect(geocoderAdresse).not.toHaveBeenCalled()
    expect(query.mock.calls[1][1]).toEqual(['HX', 'X', '1 rue A, Québec', null, null, null, 46.81, -71.21, 3])
  })

  const doublonAcronyme = () =>
    Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_acronyme_unique_lower' })

  it.each([
    ['POST', undefined, 'CHUL'],
    ['POST', undefined, 'chul'],
    ['PUT', '2', 'CHUL'],
    ['PUT', '2', 'chul'],
  ])('%s admin avec un acronyme déjà pris (%s, %s) → 409', async (method, route, acronyme) => {
    if (method === 'PUT') query.mockResolvedValueOnce({ rows: [{ id: 2, ...ADRESSE }] })
    query.mockRejectedValueOnce(doublonAcronyme())
    const res = await appel(hopitaux, { method, route, token: tokenAdmin, body: { acronyme, nom: 'Hôpital', ...ADRESSE } })

    expect(res.statusCode).toBe(409)
    expect(res.body.message).toBe(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`)
  })

  it('POST admin avec une violation d’unicité sur une autre contrainte → 500', async () => {
    query.mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_pkey' }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await appel(hopitaux, { method: 'POST', token: tokenAdmin, body: { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE } })

    expect(res.statusCode).toBe(500)
    expect(res.body.message).toBe('Une erreur interne est survenue.')
  })

  it('DELETE → 405', async () => {
    const res = await appel(hopitaux, { method: 'DELETE', route: '1', token: tokenAdmin })
    expect(res.statusCode).toBe(405)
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

})

describe('api/emplacements (écritures protégées)', () => {
  it('POST sans jeton → 401', async () => {
    const res = await appel(emplacements, { method: 'POST', body: {} })
    expect(res.statusCode).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })

  it('POST par un admin → 201 avec les valeurs calculées, sans écrire les champs calculés', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 42 }] })
      .mockResolvedValueOnce({ rows: [{ id: 42, superficie_ajuste: 875, poid_relatif: 0.2253 }] })
    const res = await appel(emplacements, {
      method: 'POST',
      token: tokenAdmin,
      body: { superficie: 250, fl_id: 6, ff_id: 8, superficie_ajuste: 1, poid_relatif: 99 },
    })

    expect(res.statusCode).toBe(201)
    expect(res.body.data.emplacement).toMatchObject({ id: 42, superficie_ajuste: 875, poid_relatif: 0.2253 })
    const [insert, valeurs] = query.mock.calls[0]
    expect(insert).not.toMatch(/superficie_ajuste|poid_relatif/)
    expect(valeurs).toHaveLength(13)
    expect(valeurs).not.toContain(99)
  })

})

describe('DELETE /api/emplacements/:id', () => {
  const sql = () => query.mock.calls.map(([q]) => q.replace(/\s+/g, ' ').trim())

  it('supprime l’emplacement et ses réservations annulées (200)', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })

    expect(res.statusCode).toBe(200)
    expect(sql()).toEqual([
      'BEGIN',
      expect.stringContaining("IS DISTINCT FROM 'cancelled'"),
      'DELETE FROM reservation WHERE emplacement_id = $1',
      'DELETE FROM emplacement WHERE id = $1',
      'COMMIT',
    ])
    expect(release).toHaveBeenCalled()
  })

  it('409 s’il reste une réservation en attente ou confirmée, sans rien supprimer', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })

    expect(res.statusCode).toBe(409)
    expect(res.body.erreur).toContain('Annulez-les')
    expect(sql().at(-1)).toBe('ROLLBACK')
    expect(sql().some((q) => q.startsWith('DELETE'))).toBe(false)
  })

  it('404 si l’emplacement n’existe pas', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '99' }, token: tokenAdmin })
    expect(res.statusCode).toBe(404)
  })

  it('409 si une réservation est créée pendant la suppression (23503)', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockRejectedValueOnce(Object.assign(new Error('fk'), { code: '23503' }))
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })
    expect(res.statusCode).toBe(409)
    expect(sql().at(-1)).toBe('ROLLBACK')
  })

  it('401 sans jeton', async () => {
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' } })
    expect(res.statusCode).toBe(401)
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

  it('refuse un non-admin (403)', async () => {
    const res = await appel(facteurs, { token: tokenUser })
    expect(res.statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('DELETE /api/emplacements/:id', () => {
  const sql = () => query.mock.calls.map(([q]) => q.replace(/\s+/g, ' ').trim())

  it('supprime l’emplacement et ses réservations annulées (200)', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })

    expect(res.statusCode).toBe(200)
    expect(sql()).toEqual([
      'BEGIN',
      expect.stringContaining("IS DISTINCT FROM 'cancelled'"),
      'DELETE FROM reservation WHERE emplacement_id = $1',
      'DELETE FROM emplacement WHERE id = $1',
      'COMMIT',
    ])
    expect(release).toHaveBeenCalled()
  })

  it('409 s’il reste une réservation en attente ou confirmée, sans rien supprimer', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })

    expect(res.statusCode).toBe(409)
    expect(res.body.erreur).toContain('Annulez-les')
    expect(sql().at(-1)).toBe('ROLLBACK')
    expect(sql().some((q) => q.startsWith('DELETE'))).toBe(false)
  })

  it('404 si l’emplacement n’existe pas', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '99' }, token: tokenAdmin })
    expect(res.statusCode).toBe(404)
  })

  it('409 si une réservation est créée pendant la suppression (23503)', async () => {
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockRejectedValueOnce(Object.assign(new Error('fk'), { code: '23503' }))
      .mockResolvedValueOnce({})
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' }, token: tokenAdmin })
    expect(res.statusCode).toBe(409)
    expect(sql().at(-1)).toBe('ROLLBACK')
  })

  it('401 sans jeton', async () => {
    const res = await appel(emplacementParId, { method: 'DELETE', query: { id: '5' } })
    expect(res.statusCode).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })
})
