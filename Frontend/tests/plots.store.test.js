// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePlotsStore } from '../src/stores/plots.js'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  localStorage.setItem('token', 'test-token')
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('usePlotsStore.changerActif', () => {
  it.each([false, true])('envoie actif = %s puis recharge toute la liste admin', async (actif) => {
    const store = usePlotsStore()
    fetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 5, actif }]), { status: 200 }))

    await store.changerActif(5, actif)

    expect(fetch.mock.calls[0][0]).toMatch(/\/emplacements\/5\/actif$/)
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'PATCH', body: JSON.stringify({ actif }) })
    expect(fetch.mock.calls[1][0]).toMatch(/\?tous=true$/)
    expect(store.plots[0].actif).toBe(actif)
  })

  it('propage le message d’erreur du serveur sans recharger', async () => {
    const store = usePlotsStore()
    fetch.mockResolvedValue(new Response(JSON.stringify({ erreur: 'Emplacement introuvable' }), { status: 404 }))

    await expect(store.changerActif(5, false)).rejects.toThrow('Emplacement introuvable')
    expect(fetch).toHaveBeenCalledOnce()
  })
})
