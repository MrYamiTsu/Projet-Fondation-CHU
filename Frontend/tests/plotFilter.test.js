// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PlotFilter from '../src/components/PlotFilter.vue'

const PLOTS = [
  { id: 1, name: 'Hall CHUL', hospital: 'CHUL', sector: 'Espace public', price: 250000, available: true },
  { id: 2, name: 'Salle attente', hospital: 'CHUL', sector: "Salle d'attente", price: 20000, available: false },
  { id: 3, name: 'Salle repos', hospital: 'HSS', sector: 'Salle du personnel', price: 500, available: true },
]

const HOSPITALS = [
  { code: 'CHUL', shortName: 'CHUL' },
  { code: 'HSS', shortName: 'Saint-Sacrement' },
]

describe('PlotFilter', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('affiche Tous les prix par défaut sans masquer les emplacements au-dessus de 100 000 $', () => {
    const wrapper = mount(PlotFilter, {
      props: {
        modelValue: { sector: '', availability: '', maxPrice: null, dateRange: null, sortBy: '' },
        plots: PLOTS,
        hospitals: HOSPITALS,
        selectedHospital: '',
        searchQuery: '',
        resultCount: 3,
      },
      global: { stubs: { VueDatePicker: true } },
    })

    expect(wrapper.text()).toContain('Tous les prix')
    const slider = wrapper.find('#filter-max-price')
    expect(Number(slider.attributes('max'))).toBe(250000)
    expect(Number(slider.element.value)).toBe(250000)
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
  })

  it('adapte les secteurs et leurs compteurs à l’établissement sélectionné', () => {
    const wrapper = mount(PlotFilter, {
      props: {
        modelValue: { sector: '', availability: '', maxPrice: null, dateRange: null, sortBy: '' },
        plots: PLOTS,
        hospitals: HOSPITALS,
        selectedHospital: 'CHUL',
        searchQuery: '',
        resultCount: 2,
      },
      global: { stubs: { VueDatePicker: true } },
    })

    const sectorOptions = wrapper.find('#filter-sector').findAll('option').map((o) => o.text())
    expect(sectorOptions).toEqual([
      'Tous les secteurs (2)',
      'Espace public (1)',
      "Salle d'attente (1)",
    ])
    expect(wrapper.text()).toContain('1 filtre actif')
  })

  it('remet maxPrice à null quand le curseur est ramené au maximum', async () => {
    const wrapper = mount(PlotFilter, {
      props: {
        modelValue: { sector: '', availability: '', maxPrice: 50000, dateRange: null, sortBy: '' },
        plots: PLOTS,
        hospitals: HOSPITALS,
        selectedHospital: '',
        searchQuery: '',
        resultCount: 2,
      },
      global: { stubs: { VueDatePicker: true } },
    })

    const slider = wrapper.find('#filter-max-price')
    await slider.setValue(250000)

    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toBeTruthy()
    expect(emitted[0][0].maxPrice).toBeNull()
  })
})
