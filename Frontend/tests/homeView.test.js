// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import HomeView from '../src/views/HomeView.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { usePlotsStore } from '../src/stores/plots.js'
import { useReservationStore } from '../src/stores/reservations.js'

const route = vi.hoisted(() => ({ query: {}, hash: '' }))

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

const HOPITAUX = [{ id: 1, acronyme: 'CHUL', nom: 'CHUL', latitude: 46.7, longitude: -71.2 }]

let hopitauxStore

beforeEach(() => {
  setActivePinia(createPinia())
  hopitauxStore = useHopitauxStore()
  vi.spyOn(usePlotsStore(), 'getPlots').mockResolvedValue()
  vi.spyOn(useReservationStore(), 'getAllConfirmedReservations').mockResolvedValue()
})

function chargerAvec(resultat) {
  vi.spyOn(hopitauxStore, 'fetchHopitaux').mockImplementation(async () => {
    hopitauxStore.chargement = true
    await Promise.resolve()
    Object.assign(hopitauxStore, resultat)
    hopitauxStore.chargement = false
  })
}

async function hopitalActifPour(hospital) {
  route.query = { hospital }
  const wrapper = mount(HomeView, { global: { stubs: { Map: true, Valuation: true, PlotFilters: true, PlotList: true } } })
  await flushPromises()
  return wrapper.findComponent({ name: 'Map' }).props('activeHospital')
}

describe('HomeView — hôpital du lien', () => {
  it('oublie un acronyme qui n’existe plus une fois la liste chargée', async () => {
    chargerAvec({ hopitaux: HOPITAUX })
    expect(await hopitalActifPour('ANCIEN')).toBe('')
  })

  it('garde un acronyme existant', async () => {
    chargerAvec({ hopitaux: HOPITAUX })
    expect(await hopitalActifPour('CHUL')).toBe('CHUL')
  })

  it('garde l’acronyme si le serveur est en panne', async () => {
    chargerAvec({ erreur: 'Serveur injoignable. Vérifiez votre connexion.' })
    expect(await hopitalActifPour('ANCIEN')).toBe('ANCIEN')
  })
})
