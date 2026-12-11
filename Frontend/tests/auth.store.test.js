// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../src/stores/auth.js'

const reponse = (ok, data) => ({ ok, json: async () => data })
const LISTE = reponse(true, { data: { users: [{ id: 5, email: 'a@b.c', role: 'admin', actif: false }] } })

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  localStorage.setItem('token', 'test-token')
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function requete(index = 0) {
  const [url, options] = fetch.mock.calls[index]
  return { url, method: options.method, body: options.body && JSON.parse(options.body), auth: options.headers.Authorization }
}

describe('gestion des utilisateurs (store auth)', () => {
  it.each([
    ['promeut un utilisateur', (s) => s.toggleUserAdmin({ id: 5, admin: false }), '/users/5/role', 'PATCH', { role: 'admin' }],
    ['rétrograde un administrateur', (s) => s.toggleUserAdmin({ id: 5, admin: true }), '/users/5/role', 'PATCH', { role: 'user' }],
    ['désactive un compte', (s) => s.changerActif(5, false), '/users/5/actif', 'PATCH', { actif: false }],
    ['réactive un compte', (s) => s.changerActif(5, true), '/users/5/actif', 'PATCH', { actif: true }],
  ])('%s sur le serveur puis recharge la liste', async (_cas, agir, chemin, method, body) => {
    fetch.mockResolvedValueOnce(reponse(true, { data: {} })).mockResolvedValueOnce(LISTE)
    const store = useAuthStore()

    const res = await agir(store)

    expect(res.success).toBe(true)
    expect(requete()).toEqual({ url: expect.stringMatching(new RegExp(`${chemin}$`)), method, body, auth: 'Bearer test-token' })
    expect(requete(1).method).toBe('GET')
    expect(store.users[0].actif).toBe(false)
  })

  it('invite sans mot de passe, renvoie le mot de passe temporaire et ne le stocke pas', async () => {
    fetch
      .mockResolvedValueOnce(reponse(true, { data: { utilisateur: { id: 9 }, motDePasseTemporaire: 'Abcd-Efgh-Jkmn' } }))
      .mockResolvedValueOnce(LISTE)
    const store = useAuthStore()

    const res = await store.addUser({ prenom: ' Ana ', nom: 'Roy', email: 'ana@b.ca', admin: true, password: 'ignore' })

    expect(res).toEqual({ success: true, temporaryPassword: 'Abcd-Efgh-Jkmn' })
    expect(requete().method).toBe('POST')
    expect(requete().body).toEqual({ prenom: 'Ana', nom: 'Roy', email: 'ana@b.ca', role: 'admin' })
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/Abcd-Efgh-Jkmn|ignore/)
  })

  it('ne recharge pas la liste et transmet le message du serveur en cas de refus', async () => {
    fetch.mockResolvedValueOnce(reponse(false, { erreur: 'Au moins un administrateur actif doit être conservé' }))

    const res = await useAuthStore().changerActif(5, false)

    expect(res).toEqual({ success: false, message: 'Au moins un administrateur actif doit être conservé' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('signale un échec réseau sans lever d’exception', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    const res = await useAuthStore().toggleUserAdmin({ id: 5, admin: false })

    expect(res.success).toBe(false)
  })
})

describe('changement de mot de passe forcé (store auth)', () => {
  it('remplace le jeton par celui renvoyé par le serveur', async () => {
    fetch.mockResolvedValueOnce(reponse(true, { data: { utilisateur: { id: 5 }, token: 'nouveau-jeton' } }))
    const store = useAuthStore()

    const res = await store.completeForcedPasswordChange('nouveauMdp1', 'nouveauMdp1')

    expect(res.success).toBe(true)
    expect(requete().auth).toBe('Bearer test-token')
    expect(store.token).toBe('nouveau-jeton')
    expect(localStorage.getItem('token')).toBe('nouveau-jeton')
  })
})
