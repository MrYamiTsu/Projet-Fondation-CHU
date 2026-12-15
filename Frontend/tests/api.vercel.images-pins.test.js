import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Readable } from 'node:stream'
import jwt from 'jsonwebtoken'

const query = vi.fn()
vi.mock('../api/_db.js', () => ({ default: { query: (...args) => query(...args) } }))

const { default: etages } = await import('../api/etages.js')
const { default: pins } = await import('../api/pins.js')
const { default: hopitaux } = await import('../api/hopitaux.js')
const { signer } = await import('../api/_cloudinary.js')
const { default: imageEmplacement } = await import('../api/emplacements/image.js')

const SECRET = 'secret-de-test'
const tokenUser = jwt.sign({ id: 7, role: 'user' }, SECRET)
const tokenAdmin = jwt.sign({ id: 1, role: 'admin' }, SECRET)

function reponse() {
  return {
    statusCode: 200,
    body: undefined,
    setHeader() {},
    status(c) { this.statusCode = c; return this },
    json(b) { this.body = b; return this },
    end() { return this },
  }
}

async function requeteMultipart({ route, token, fichier, method = 'PUT' }) {
  const form = new FormData()
  if (fichier) form.append('image', fichier, 'plan.png')
  const r = new Request('http://localhost/', { method: 'POST', body: form })
  const corps = Buffer.from(await r.arrayBuffer())

  const req = Readable.from([corps])
  req.method = method
  req.url = '/api/etages'
  req.headers = { 'content-type': r.headers.get('content-type') }
  if (token) req.headers.authorization = `Bearer ${token}`
  req.query = { route }
  return req
}

function requeteJson({ method, route, token, body }) {
  return {
    method,
    url: '/api/pins',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    query: route === undefined ? {} : { route },
    body,
  }
}

const fetchOriginal = globalThis.fetch

beforeEach(() => {
  query.mockReset()
  process.env.JWT_SECRET = SECRET
  process.env.CLOUDINARY_CLOUD_NAME = 'demo'
  process.env.CLOUDINARY_API_KEY = 'cle'
  process.env.CLOUDINARY_API_SECRET = 'secret'
  globalThis.fetch = vi.fn()
})

afterEach(() => {
  globalThis.fetch = fetchOriginal
})

describe('PUT /api/etages/:id/image', () => {
  it('envoie l’image à Cloudinary et enregistre l’URL', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'etages/ancienne' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, image_url: 'https://img/nouvelle.png' }] })
    globalThis.fetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ secure_url: 'https://img/nouvelle.png', public_id: 'etages/nouvelle' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))

    const req = await requeteMultipart({
      route: '3/image',
      token: tokenAdmin,
      fichier: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    })
    const res = reponse()
    await etages(req, res)

    expect(res.statusCode).toBe(200)
    expect(res.body.image_url).toBe('https://img/nouvelle.png')
    expect(query.mock.calls[1][1]).toEqual(['https://img/nouvelle.png', 'etages/nouvelle', 3])

    const [urlUpload, optsUpload] = globalThis.fetch.mock.calls[0]
    expect(urlUpload).toBe('https://api.cloudinary.com/v1_1/demo/image/upload')
    expect(optsUpload.body.get('folder')).toBe('etages')
    expect(optsUpload.body.get('file')).toBeInstanceOf(Blob)

    expect(globalThis.fetch.mock.calls[1][0]).toBe('https://api.cloudinary.com/v1_1/demo/image/destroy')
    expect(globalThis.fetch.mock.calls[1][1].body.get('public_id')).toBe('etages/ancienne')
  })

  it('refuse un utilisateur non admin (403)', async () => {
    const req = await requeteMultipart({
      route: '3/image',
      token: tokenUser,
      fichier: new Blob([new Uint8Array([1])], { type: 'image/png' }),
    })
    const res = reponse()
    await etages(req, res)
    expect(res.statusCode).toBe(403)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('refuse une image de plus de 4 Mo (413)', async () => {
    const req = await requeteMultipart({
      route: '3/image',
      token: tokenAdmin,
      fichier: new Blob([new Uint8Array(4 * 1024 * 1024 + 100 * 1024)], { type: 'image/png' }),
    })
    const res = reponse()
    await etages(req, res)
    expect(res.statusCode).toBe(413)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('supprime l’image Cloudinary si la mise à jour en BD échoue', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: null }] })
      .mockRejectedValueOnce(new Error('BD indisponible'))
    globalThis.fetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ secure_url: 'u', public_id: 'etages/orpheline' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const req = await requeteMultipart({
      route: '3/image',
      token: tokenAdmin,
      fichier: new Blob([new Uint8Array([1])], { type: 'image/jpeg' }),
    })
    const res = reponse()
    await etages(req, res)

    expect(res.statusCode).toBe(500)
    expect(globalThis.fetch.mock.calls[1][1].body.get('public_id')).toBe('etages/orpheline')
  })

})

describe('DELETE /api/etages/:id/image', () => {
  it('retire l’image, supprime les pins de l’étage et l’image Cloudinary', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'etages/plan' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, image_url: null }] })
      .mockResolvedValueOnce({ rowCount: 2 })
    globalThis.fetch.mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))

    const res = reponse()
    await etages(requeteJson({ method: 'DELETE', route: '3/image', token: tokenAdmin }), res)

    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[2][0]).toContain('DELETE FROM pin_emplacement')
    expect(globalThis.fetch.mock.calls[0][1].body.get('public_id')).toBe('etages/plan')
  })

})

describe('PUT /api/hopitaux/:id/image', () => {
  const png = (taille = 3) => new Blob([new Uint8Array(taille)], { type: 'image/png' })
  const envoyer = async (options) => {
    const res = reponse()
    await hopitaux(await requeteMultipart({ route: '3/image', token: tokenAdmin, fichier: png(), ...options }), res)
    return res
  }
  const uploadReussi = (publicId = 'hopitaux/nouvelle') =>
    new Response(JSON.stringify({ secure_url: 'https://img/nouvelle.png', public_id: publicId }))

  it('envoie la photo dans le dossier hopitaux, l’enregistre et supprime l’ancienne', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'hopitaux/ancienne' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, image_url: 'https://img/nouvelle.png' }] })
    globalThis.fetch
      .mockResolvedValueOnce(uploadReussi())
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))

    const res = await envoyer()

    expect(res.statusCode).toBe(200)
    expect(res.body.data.hopital).toEqual({ id: 3, image_url: 'https://img/nouvelle.png' })
    expect(query.mock.calls[1][1]).toEqual(['https://img/nouvelle.png', 'hopitaux/nouvelle', 3])
    expect(globalThis.fetch.mock.calls[0][1].body.get('folder')).toBe('hopitaux')
    expect(globalThis.fetch.mock.calls[1][1].body.get('public_id')).toBe('hopitaux/ancienne')
  })

  it('lit le fichier sans toucher à req.body, dont le getter Vercel consommerait le flux', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
    globalThis.fetch.mockResolvedValueOnce(uploadReussi())
    const req = await requeteMultipart({ route: '3/image', token: tokenAdmin, fichier: png() })
    Object.defineProperty(req, 'body', { get() { throw new Error('flux déjà consommé') } })
    const res = reponse()

    await hopitaux(req, res)

    expect(res.statusCode).toBe(200)
    expect(globalThis.fetch).toHaveBeenCalledOnce()
  })

  it.each([
    ['sans jeton', undefined, 401],
    ['par un utilisateur non admin', tokenUser, 403],
  ])('refuse un envoi %s', async (_cas, token, status) => {
    const res = await envoyer({ token })

    expect(res.statusCode).toBe(status)
    expect(query).not.toHaveBeenCalled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['sans fichier', { fichier: undefined }, 'Veuillez fournir une image'],
    ['d’un type non accepté', { fichier: new Blob(['x'], { type: 'image/gif' }) }, "L'image doit être au format JPEG, PNG ou WebP"],
    ['de plus de 4 Mo', { fichier: png(4 * 1024 * 1024 + 1) }, "L'image ne doit pas dépasser 4 Mo"],
    ['avec un id invalide', { route: 'abc/image' }, "Identifiant d'hôpital invalide"],
  ])('répond 400 à un envoi %s, sans rien écrire', async (_cas, options, message) => {
    const res = await envoyer(options)

    expect(res.statusCode).toBe(400)
    expect(res.body.message).toBe(message)
    expect(query).not.toHaveBeenCalled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('répond 404 pour un hôpital inexistant, sans envoyer l’image', async () => {
    query.mockResolvedValueOnce({ rows: [] })

    const res = await envoyer()

    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBe('Hôpital introuvable')
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('supprime la photo envoyée si l’enregistrement en base échoue', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'hopitaux/ancienne' }] })
      .mockRejectedValueOnce(new Error('BD indisponible'))
    globalThis.fetch
      .mockResolvedValueOnce(uploadReussi('hopitaux/orpheline'))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await envoyer()

    expect(res.statusCode).toBe(500)
    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
    expect(globalThis.fetch.mock.calls[1][1].body.get('public_id')).toBe('hopitaux/orpheline')
  })
})

describe('DELETE /api/hopitaux/:id/image', () => {
  const retirer = async (token = tokenAdmin) => {
    const res = reponse()
    await hopitaux(requeteJson({ method: 'DELETE', route: '3/image', token }), res)
    return res
  }

  it('vide les colonnes image puis supprime la photo Cloudinary', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'hopitaux/photo' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, image_url: null }] })
    globalThis.fetch.mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))

    const res = await retirer()

    expect(res.statusCode).toBe(200)
    expect(res.body.data.hopital).toEqual({ id: 3, image_url: null })
    expect(query.mock.calls[1][1]).toEqual([null, null, 3])
    expect(globalThis.fetch.mock.calls[0][1].body.get('public_id')).toBe('hopitaux/photo')
  })

  it('répond 403 à un utilisateur non admin', async () => {
    const res = await retirer(tokenUser)

    expect(res.statusCode).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it.each([
    ['un hôpital inexistant', [], 'Hôpital introuvable'],
    ['un hôpital sans photo', [{ id: 3, image_public_id: null }], "Cet hôpital n'a pas d'image"],
  ])('répond 404 pour %s, sans appeler Cloudinary', async (_cas, rows, message) => {
    query.mockResolvedValueOnce({ rows })

    const res = await retirer()

    expect(res.statusCode).toBe(404)
    expect(res.body.message).toBe(message)
    expect(query).toHaveBeenCalledOnce()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })
})

describe('api/pins', () => {
  const corps = { etage_id: 3, emplacement_id: 5, x: 0.25, y: 0.75 }

  it('POST crée le pin et renvoie les infos de l’emplacement (201)', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, hopital_id: 1, image_url: 'https://img' }] })
      .mockResolvedValueOnce({ rows: [{ id: 5, composante_id: 1, lieu_specifique: 'Hall' }] })
      .mockResolvedValueOnce({ rows: [{ id: 11, etage_id: 3, emplacement_id: 5 }] })

    const res = reponse()
    await pins(requeteJson({ method: 'POST', token: tokenAdmin, body: corps }), res)

    expect(res.statusCode).toBe(201)
    expect(res.body).toMatchObject({ id: 11, lieu_specifique: 'Hall' })
    expect(query.mock.calls[2][0]).toContain('ON CONFLICT (emplacement_id)')
    expect(query.mock.calls[2][1]).toEqual([1, 3, 5, 0.25, 0.75])
  })

  it.each([
    ['un emplacement d’un autre hôpital', {}, { composante_id: 2 }],
    ['un étage inactif', { actif: false }, {}],
    ['un emplacement inactif', {}, { actif: false }],
  ])('POST refuse %s (409)', async (_cas, etage, emplacement) => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, hopital_id: 1, actif: true, image_url: 'https://img', ...etage }] })
      .mockResolvedValueOnce({ rows: [{ id: 5, composante_id: 1, actif: true, ...emplacement }] })
    const res = reponse()
    await pins(requeteJson({ method: 'POST', token: tokenAdmin, body: corps }), res)
    expect(res.statusCode).toBe(409)
    expect(query).toHaveBeenCalledTimes(2)
  })

  it('POST refuse un étage sans image (409)', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, hopital_id: 1, image_url: null }] })
    const res = reponse()
    await pins(requeteJson({ method: 'POST', token: tokenAdmin, body: corps }), res)
    expect(res.statusCode).toBe(409)
  })

  it('POST refuse des coordonnées hors de [0, 1] (400)', async () => {
    const res = reponse()
    await pins(requeteJson({ method: 'POST', token: tokenAdmin, body: { ...corps, x: 1.5 } }), res)
    expect(res.statusCode).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('POST refuse un non-admin (403)', async () => {
    const res = reponse()
    await pins(requeteJson({ method: 'POST', token: tokenUser, body: corps }), res)
    expect(res.statusCode).toBe(403)
  })

  it('DELETE /:id supprime le pin', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 11 }] })
    const res = reponse()
    await pins(requeteJson({ method: 'DELETE', route: '11', token: tokenAdmin }), res)
    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[0][1]).toEqual([11])
  })

})

describe('signature Cloudinary', () => {
  it('suit le format documenté (paramètres triés + secret, SHA-1)', () => {
    expect(
      signer({ eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: 1315060510 }, 'abcd'),
    ).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e')
  })
})

describe('/api/emplacements/:id/image', () => {
  const PNG = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })

  async function appelImage({ method = 'PUT', token = tokenAdmin, fichier = PNG(), id = '3' } = {}) {
    const req = await requeteMultipart({ method, token, fichier })
    req.query = { id }
    const res = reponse()
    await imageEmplacement(req, res)
    return res
  }

  it.each([
    ['PUT', null, 401],
    ['PUT', tokenUser, 403],
    ['DELETE', null, 401],
    ['DELETE', tokenUser, 403],
  ])('%s refuse un accès non admin (%#)', async (method, token, statut) => {
    const res = await appelImage({ method, token })
    expect(res.statusCode).toBe(statut)
    expect(query).not.toHaveBeenCalled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('PUT remplace l’image et supprime l’ancienne de Cloudinary', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'emplacements/ancienne' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, image_url: 'https://img/n.png' }] })
    globalThis.fetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ secure_url: 'https://img/n.png', public_id: 'emplacements/n' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))

    const res = await appelImage()

    expect(res.statusCode).toBe(200)
    expect(res.body.data.emplacement.image_url).toBe('https://img/n.png')
    expect(query.mock.calls[1][1]).toEqual(['https://img/n.png', 'emplacements/n', 3])
    expect(globalThis.fetch.mock.calls[0][1].body.get('folder')).toBe('emplacements')
    expect(globalThis.fetch.mock.calls[1][1].body.get('public_id')).toBe('emplacements/ancienne')
  })

  it.each([
    ['un type non image', { fichier: new Blob([new Uint8Array([1])], { type: 'text/plain' }) }, 400],
    ['un formulaire sans image', { fichier: null }, 400],
    ['un id invalide', { id: 'abc' }, 400],
  ])('PUT refuse %s sans rien envoyer', async (_cas, options, statut) => {
    const res = await appelImage(options)
    expect(res.statusCode).toBe(statut)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('PUT renvoie 404 pour un emplacement introuvable, sans envoi à Cloudinary', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const res = await appelImage()
    expect(res.statusCode).toBe(404)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['la BD échoue', () => query.mockRejectedValueOnce(new Error('BD indisponible')), 500],
    ['l’emplacement disparaît', () => query.mockResolvedValueOnce({ rows: [] }), 404],
  ])('PUT supprime l’image envoyée si %s', async (_cas, preparerMaj, statut) => {
    query.mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: null }] })
    preparerMaj()
    globalThis.fetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ secure_url: 'u', public_id: 'emplacements/orpheline' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await appelImage()

    expect(res.statusCode).toBe(statut)
    expect(globalThis.fetch.mock.calls[1][1].body.get('public_id')).toBe('emplacements/orpheline')
  })

  it('DELETE vide l’image en BD puis la supprime de Cloudinary', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 3, image_public_id: 'emplacements/a' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 3, image_url: null }] })
    globalThis.fetch.mockResolvedValueOnce(new Response(JSON.stringify({ result: 'ok' })))

    const res = await appelImage({ method: 'DELETE' })

    expect(res.statusCode).toBe(200)
    expect(query.mock.calls[1][1]).toEqual([3])
    expect(globalThis.fetch.mock.calls[0][1].body.get('public_id')).toBe('emplacements/a')
  })

  it.each([
    ['emplacement introuvable', []],
    ['emplacement sans image', [{ id: 3, image_public_id: null }]],
  ])('DELETE renvoie 404 : %s', async (_cas, rows) => {
    query.mockResolvedValueOnce({ rows })
    const res = await appelImage({ method: 'DELETE' })
    expect(res.statusCode).toBe(404)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })
})
