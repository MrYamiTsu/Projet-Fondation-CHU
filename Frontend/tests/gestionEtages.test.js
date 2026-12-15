// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import GestionEtages from '../src/components/GestionEtages.vue'
import { useEtagesStore } from '../src/stores/etages.js'

const HDQ = { id: 4, acronyme: 'HDQ', nom: 'L’Hôtel-Dieu de Québec' }
const ACTIF = { id: 1, nom: 'RDC', niveau: 0, actif: true, acronyme: 'HDQ', hopital_nom: 'L’Hôtel-Dieu de Québec', pins: [] }
const INACTIF = { ...ACTIF, id: 2, nom: 'Sous-sol', niveau: -1, actif: false, adresse: '11 côte du Palais', ville: 'Québec', province: 'QC' }

let etagesStore

beforeEach(() => {
  setActivePinia(createPinia())
  etagesStore = useEtagesStore()
  vi.spyOn(etagesStore, 'fetchEtagesByHospital').mockResolvedValue()
})

async function monter(etages = []) {
  etagesStore.fetchEtagesByHospital.mockImplementation(async () => {
    etagesStore.etages = etages
  })
  const wrapper = mount(GestionEtages, {
    props: { hopital: HDQ },
    attachTo: document.body,
    global: { stubs: { EtageImageModal: true } },
  })
  await flushPromises()
  return wrapper
}

const dialogue = () => document.body.querySelector('[role="alertdialog"]')

describe('GestionEtages — hôpital reçu', () => {
  it('charge tous les étages de l’hôpital reçu, puis ceux du nouvel hôpital', async () => {
    const wrapper = await monter()
    expect(etagesStore.fetchEtagesByHospital).toHaveBeenCalledWith(4, true)

    await wrapper.setProps({ hopital: { id: 9, acronyme: 'NOUV', nom: 'Hôpital renommé' } })

    expect(etagesStore.fetchEtagesByHospital).toHaveBeenLastCalledWith(9, true)
    wrapper.unmount()
  })
})

describe('GestionEtages — hôpital sans étage', () => {
  it('n’affiche plus le chargement sans fin une fois la réponse vide reçue', async () => {
    const wrapper = await monter()

    expect(wrapper.find('.fa-spinner').exists()).toBe(false)
    expect(wrapper.find('[data-test="aucun-etage"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('affiche le chargement tant que les étages sont demandés', async () => {
    const wrapper = await monter()
    etagesStore.loading = true
    await flushPromises()

    expect(wrapper.find('.fa-spinner').exists()).toBe(true)
    expect(wrapper.find('[data-test="aucun-etage"]').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('GestionEtages — ajout d’un étage', () => {
  it('garde la fenêtre ouverte avec le message d’erreur quand la création échoue', async () => {
    vi.spyOn(etagesStore, 'createEtage').mockRejectedValue(new Error('Ce niveau existe déjà'))
    const wrapper = await monter()

    await wrapper.find('[data-test="bouton-ajouter-etage"]').trigger('click')
    const formulaire = document.body.querySelector('form')
    formulaire.querySelector('#etage-nom').value = 'RDC'
    formulaire.querySelector('#etage-nom').dispatchEvent(new Event('input'))
    formulaire.dispatchEvent(new Event('submit'))
    await flushPromises()

    expect(etagesStore.createEtage).toHaveBeenCalledWith({ hopital_id: 4, niveau: 0, nom: 'RDC' })
    expect(document.body.querySelector('form [role="alert"]').textContent).toContain('Ce niveau existe déjà')
    wrapper.unmount()
  })
})

describe('GestionEtages — étages inactifs', () => {
  it.each([
    ['liste l’étage inactif avec les infos de son hôpital', [ACTIF, INACTIF], ['Sous-sol', 'HDQ', 'L’Hôtel-Dieu de Québec', '11 côte du Palais, Québec (QC)'], 1],
    ['affiche un état vide sans étage inactif', [ACTIF], [], 0],
  ])('%s', async (_cas, etages, textes, nbReactiver) => {
    const wrapper = await monter(etages)
    const section = wrapper.find('[data-test="etages-inactifs"]')

    expect(section.element.open).toBe(false)
    for (const texte of textes) expect(section.text()).toContain(texte)
    expect(section.findAll('li button')).toHaveLength(nbReactiver)
    expect(wrapper.findAll('button[aria-label="Désactiver cet étage"]')).toHaveLength(1)
    wrapper.unmount()
  })

  it.each([
    ['désactive un étage actif', 'button[aria-label="Désactiver cet étage"]', 'DESACTIVER', 1, false],
    ['réactive un étage inactif', '[data-test="etages-inactifs"] li button', 'REACTIVER', 2, true],
  ])('%s seulement après la double confirmation', async (_cas, selecteur, mot, id, attendu) => {
    const changer = vi.spyOn(etagesStore, 'changerActif').mockResolvedValue()
    const wrapper = await monter([ACTIF, INACTIF])

    await wrapper.find(selecteur).trigger('click')
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()
    const saisie = dialogue().querySelector('input')
    saisie.value = 'AUTRE'
    saisie.dispatchEvent(new Event('input'))
    await flushPromises()
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()
    expect(changer).not.toHaveBeenCalled()

    saisie.value = mot
    saisie.dispatchEvent(new Event('input'))
    await flushPromises()
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()

    expect(changer).toHaveBeenCalledWith(id, attendu)
    expect(dialogue()).toBeNull()
    wrapper.unmount()
  })
})
