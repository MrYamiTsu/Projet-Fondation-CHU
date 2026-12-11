// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AdminView from '../src/views/AdminView.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { usePlotsStore } from '../src/stores/plots.js'
import { useEtagesStore } from '../src/stores/etages.js'
import { useAuthStore } from '../src/stores/auth.js'

vi.mock('vue-router', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))

const HOPITAUX = [
  { id: 4, acronyme: 'HDQ', nom: 'L’Hôtel-Dieu de Québec' },
  { id: 9, acronyme: 'NOUV', nom: 'Hôpital renommé' },
]

let hopitauxStore
let etagesStore

beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().currentUser = { role: 'admin' }
  hopitauxStore = useHopitauxStore()
  etagesStore = useEtagesStore()
  vi.spyOn(usePlotsStore(), 'getPlots').mockResolvedValue()
  vi.spyOn(etagesStore, 'fetchEtagesByHospital').mockResolvedValue()
  vi.spyOn(hopitauxStore, 'fetchHopitaux').mockImplementation(async () => {
    hopitauxStore.hopitaux = HOPITAUX
  })
})

async function monter() {
  const wrapper = mount(AdminView, { global: { stubs: { RouterLink: true, EtageImageModal: true } } })
  await flushPromises()
  return wrapper
}

describe('AdminView — hôpitaux tirés de la base de données', () => {
  it('filtre les emplacements par les acronymes chargés depuis le serveur', async () => {
    const wrapper = await monter()

    const valeurs = wrapper.find('select').findAll('option').map((option) => option.element.value)

    expect(hopitauxStore.fetchHopitaux).toHaveBeenCalledOnce()
    expect(valeurs).toEqual(['', 'HDQ', 'NOUV'])
  })

  it('affiche d’abord les plans d’étages du premier hôpital chargé', async () => {
    await monter()

    expect(etagesStore.fetchEtagesByHospital).toHaveBeenCalledWith(4, true)
  })

  it('charge les plans d’étages de l’hôpital choisi par son id', async () => {
    const wrapper = await monter()
    await wrapper.findAll('button').find((bouton) => bouton.text() === "Plans d'étages").trigger('click')

    const [, deuxiemeHopital] = wrapper.findAll('div.flex-wrap > button')
    await deuxiemeHopital.trigger('click')

    expect(etagesStore.fetchEtagesByHospital).toHaveBeenLastCalledWith(9, true)
  })

  it('signale l’échec du chargement des hôpitaux et permet de réessayer', async () => {
    hopitauxStore.fetchHopitaux.mockImplementationOnce(async () => {
      hopitauxStore.erreur = 'Serveur injoignable. Vérifiez votre connexion.'
    })
    const wrapper = await monter()
    const alerte = wrapper.find('[role="alert"]')
    expect(alerte.exists()).toBe(true)

    hopitauxStore.fetchHopitaux.mockImplementationOnce(async () => {
      hopitauxStore.erreur = ''
      hopitauxStore.hopitaux = HOPITAUX
    })
    await alerte.find('button').trigger('click')
    await flushPromises()

    expect(hopitauxStore.fetchHopitaux).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(etagesStore.fetchEtagesByHospital).toHaveBeenLastCalledWith(4, true)
  })
})

describe('AdminView — aucun hôpital', () => {
  it('propose d’aller gérer les hôpitaux quand la liste chargée est vide', async () => {
    hopitauxStore.fetchHopitaux.mockImplementationOnce(async () => {
      hopitauxStore.hopitaux = []
    })
    const wrapper = await monter()
    await wrapper.findAll('button').find((bouton) => bouton.text() === "Plans d'étages").trigger('click')

    const etat = wrapper.find('[data-test="aucun-hopital"]')
    expect(etat.exists()).toBe(true)
    expect(etat.findComponent({ name: 'RouterLink' }).vm.$attrs.to).toEqual({ name: 'admin-hopitaux' })
  })

  it('n’affiche pas cet état si le chargement a échoué', async () => {
    hopitauxStore.fetchHopitaux.mockImplementationOnce(async () => {
      hopitauxStore.erreur = 'Serveur injoignable. Vérifiez votre connexion.'
    })
    const wrapper = await monter()
    await wrapper.findAll('button').find((bouton) => bouton.text() === "Plans d'étages").trigger('click')

    expect(wrapper.find('[data-test="aucun-hopital"]').exists()).toBe(false)
  })
})

describe('AdminView — hôpital sans étage', () => {
  async function ouvrirPlans() {
    const wrapper = await monter()
    await wrapper.findAll('button').find((bouton) => bouton.text() === "Plans d'étages").trigger('click')
    return wrapper
  }

  it('n’affiche plus le chargement sans fin une fois la réponse vide reçue', async () => {
    const wrapper = await ouvrirPlans()

    expect(wrapper.find('.fa-spinner').exists()).toBe(false)
    expect(wrapper.find('[data-test="aucun-etage"]').exists()).toBe(true)
  })

  it('affiche le chargement tant que les étages sont demandés', async () => {
    const wrapper = await ouvrirPlans()
    etagesStore.loading = true
    await flushPromises()

    expect(wrapper.find('.fa-spinner').exists()).toBe(true)
    expect(wrapper.find('[data-test="aucun-etage"]').exists()).toBe(false)
  })
})

describe('AdminView — activation d’un emplacement', () => {
  it.each([
    ['', 2],
    ['available', 1],
    ['reserved', 1],
  ])('le filtre de statut « %s » garde %i emplacement(s) actif(s)', async (statut, attendu) => {
    const plotsStore = usePlotsStore()
    plotsStore.plots = [
      { id: 1, name: 'A', hospital: 'HDQ', available: true, actif: true },
      { id: 2, name: 'B', hospital: 'HDQ', available: false, actif: true },
      { id: 3, name: 'C', hospital: 'HDQ', available: true, actif: false },
    ]
    const wrapper = await monter()

    await wrapper.findAll('select')[1].setValue(statut)

    expect(wrapper.findAll('tbody button:has(.fa-ban)')).toHaveLength(attendu)
    expect(wrapper.find('tbody').text()).not.toContain('C')
  })

  it('range les inactifs dans leur section, filtrés par la recherche et l’hôpital', async () => {
    const plotsStore = usePlotsStore()
    plotsStore.plots = [
      { id: 1, name: 'Aile A', hospital: 'HDQ', sector: 'Urgence', available: true, actif: true },
      { id: 2, name: 'Aile B', hospital: 'HDQ', sector: 'Cardio', available: true, actif: false },
      { id: 3, name: 'Aile C', hospital: 'CHUL', sector: 'Pédiatrie', available: true, actif: false },
    ]
    const wrapper = await monter()
    const section = () => wrapper.find('[data-test="emplacements-inactifs"]')

    expect(section().element.open).toBe(false)
    expect(section().text()).toContain('Cardio')
    expect(section().findAll('li button')).toHaveLength(2)
    expect(wrapper.find('tbody').text()).not.toContain('Aile B')

    await wrapper.find('input[type="text"]').setValue('pédiatrie')
    expect(section().findAll('li')).toHaveLength(1)
    expect(section().text()).toContain('CHUL')
  })

  it.each([
    ['désactive un emplacement actif', true, 'tbody button:has(.fa-ban)', 'DESACTIVER', false],
    ['réactive un emplacement inactif depuis la section', false, '[data-test="emplacements-inactifs"] li button', 'REACTIVER', true],
  ])('%s seulement après la double confirmation', async (_cas, actif, selecteur, mot, attendu) => {
    const plotsStore = usePlotsStore()
    const changer = vi.spyOn(plotsStore, 'changerActif').mockResolvedValue()
    plotsStore.plots = [{ id: 5, name: 'Aile A', hospital: 'HDQ', available: true, actif }]
    const wrapper = mount(AdminView, { attachTo: document.body, global: { stubs: { RouterLink: true, EtageImageModal: true } } })
    await flushPromises()
    const dialogue = () => document.body.querySelector('[role="alertdialog"]')

    await wrapper.find(selecteur).trigger('click')
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()
    const saisie = dialogue().querySelector('input')
    saisie.value = mot
    saisie.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(changer).not.toHaveBeenCalled()
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()

    expect(changer).toHaveBeenCalledWith(5, attendu)
    expect(dialogue()).toBeNull()
    expect(document.activeElement).toBe(wrapper.find('[data-test="emplacements-inactifs"] summary').element)
    wrapper.unmount()
  })
})

describe('AdminView — étages inactifs', () => {
  const ACTIF = { id: 1, nom: 'RDC', niveau: 0, actif: true, acronyme: 'HDQ', hopital_nom: 'L’Hôtel-Dieu de Québec', pins: [] }
  const INACTIF = { ...ACTIF, id: 2, nom: 'Sous-sol', niveau: -1, actif: false, adresse: '11 côte du Palais', ville: 'Québec', province: 'QC' }

  async function ouvrirPlans(etages) {
    etagesStore.fetchEtagesByHospital.mockImplementation(async () => {
      etagesStore.etages = etages
    })
    const wrapper = mount(AdminView, { attachTo: document.body, global: { stubs: { RouterLink: true, EtageImageModal: true } } })
    await flushPromises()
    await wrapper.findAll('button').find((bouton) => bouton.text() === "Plans d'étages").trigger('click')
    return wrapper
  }

  it.each([
    ['liste l’étage inactif avec les infos de son hôpital', [ACTIF, INACTIF], ['Sous-sol', 'HDQ', 'L’Hôtel-Dieu de Québec', '11 côte du Palais, Québec (QC)'], 1],
    ['affiche un état vide sans étage inactif', [ACTIF], [], 0],
  ])('%s', async (_cas, etages, textes, nbReactiver) => {
    const wrapper = await ouvrirPlans(etages)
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
    const wrapper = await ouvrirPlans([ACTIF, INACTIF])
    const dialogue = () => document.body.querySelector('[role="alertdialog"]')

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

describe('AdminView — activation des comptes', () => {
  const ACTIF = { id: 5, name: 'Ana Roy', email: 'ana@b.ca', admin: false, actif: true }
  const INACTIF = { id: 6, name: 'Luc Gagnon', email: 'luc@b.ca', admin: false, actif: false }

  async function ouvrirUtilisateurs() {
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'fetchUsers').mockImplementation(async () => {
      authStore.users = [ACTIF, INACTIF]
    })
    const wrapper = mount(AdminView, { attachTo: document.body, global: { stubs: { RouterLink: true, EtageImageModal: true } } })
    await flushPromises()
    await wrapper.findAll('button').find((bouton) => bouton.text().startsWith('Utilisateurs')).trigger('click')
    return { wrapper, authStore }
  }

  it.each([
    ['désactive un compte actif', 'button[aria-label="Désactiver ce compte"]', 'DESACTIVER', 5, false],
    ['réactive un compte inactif', 'button[aria-label="Réactiver ce compte"]', 'REACTIVER', 6, true],
  ])('%s seulement après la double confirmation', async (_cas, selecteur, mot, id, attendu) => {
    const { wrapper, authStore } = await ouvrirUtilisateurs()
    const changer = vi.spyOn(authStore, 'changerActif').mockResolvedValue({ success: true })
    const dialogue = () => document.body.querySelector('[role="alertdialog"]')

    expect(wrapper.findAll(selecteur)).toHaveLength(1)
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

  it('garde la fenêtre ouverte avec le message du serveur en cas de refus', async () => {
    const { wrapper, authStore } = await ouvrirUtilisateurs()
    vi.spyOn(authStore, 'changerActif').mockResolvedValue({ success: false, message: 'Au moins un administrateur actif doit être conservé' })
    const dialogue = () => document.body.querySelector('[role="alertdialog"]')

    await wrapper.find('button[aria-label="Désactiver ce compte"]').trigger('click')
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()
    const saisie = dialogue().querySelector('input')
    saisie.value = 'DESACTIVER'
    saisie.dispatchEvent(new Event('input'))
    await flushPromises()
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()

    expect(dialogue().textContent).toContain('Au moins un administrateur actif doit être conservé')
    wrapper.unmount()
  })
})
