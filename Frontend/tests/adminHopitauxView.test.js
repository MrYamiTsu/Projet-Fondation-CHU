// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AdminHopitauxView from '../src/views/AdminHopitauxView.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'

let store

beforeEach(() => {
  setActivePinia(createPinia())
  store = useHopitauxStore()
  vi.spyOn(store, 'fetchHopitaux').mockResolvedValue()
})

async function monter() {
  const wrapper = mount(AdminHopitauxView, { global: { stubs: { RouterLink: true } } })
  await flushPromises()
  return wrapper
}

describe('AdminHopitauxView', () => {
  it('charge la liste des hôpitaux à l’ouverture', async () => {
    await monter()

    expect(store.fetchHopitaux).toHaveBeenCalledOnce()
  })

  it('n’affiche plus l’état d’une visite précédente en revenant sur la page', async () => {
    store.erreurAjout = 'Accès refusé'
    store.hopitalSelectionne = { id: 2, nom: 'HSFA' }
    store.emplacements = [{ id: 4, lieu_specifique: 'Hall' }]

    const wrapper = await monter()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(store.hopitalSelectionne).toBeNull()
  })

  it('affiche l’adresse complète de chaque hôpital de la liste', async () => {
    store.hopitaux = [
      { id: 1, acronyme: 'CHUL', nom: 'CHUL', adresse: '2705 Boulevard Laurier', ville: 'Québec', province: 'QC', code_postal: null },
    ]
    const wrapper = await monter()

    expect(wrapper.find('li').text()).toContain('2705 Boulevard Laurier, Québec (QC)')
  })

  it('charge les emplacements de l’hôpital cliqué', async () => {
    const selection = vi.spyOn(store, 'selectionnerHopital').mockResolvedValue()
    store.hopitaux = [{ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' }]
    const wrapper = await monter()

    await wrapper.find('li button').trigger('click')

    expect(selection).toHaveBeenCalledWith({ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' })
  })
})
