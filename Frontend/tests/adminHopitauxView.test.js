// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AdminHopitauxView from '../src/views/AdminHopitauxView.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { useEtagesStore } from '../src/stores/etages.js'

let store

beforeEach(() => {
  setActivePinia(createPinia())
  store = useHopitauxStore()
  vi.spyOn(store, 'fetchHopitaux').mockResolvedValue()
})

async function monter(options = {}) {
  const wrapper = mount(AdminHopitauxView, { global: { stubs: { RouterLink: true } }, ...options })
  await flushPromises()
  return wrapper
}

describe('AdminHopitauxView', () => {
  it('charge la liste des hôpitaux à l’ouverture', async () => {
    await monter()

    expect(store.fetchHopitaux).toHaveBeenCalledOnce()
  })

  it('n’affiche plus l’état d’une visite précédente en revenant sur la page', async () => {
    store.erreurEnvoi = 'Accès refusé'
    store.hopitalSelectionne = { id: 2, nom: 'HSFA' }
    store.emplacements = [{ id: 4, lieu_specifique: 'Hall' }]

    const wrapper = await monter()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(store.hopitalSelectionne).toBeNull()
  })

  it('charge les emplacements de l’hôpital cliqué', async () => {
    const selection = vi.spyOn(store, 'selectionnerHopital').mockResolvedValue()
    store.hopitaux = [{ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' }]
    const wrapper = await monter()

    await wrapper.find('li button[aria-pressed]').trigger('click')

    expect(selection).toHaveBeenCalledWith({ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' })
  })

  it('cache les options jusqu’à l’ouverture du menu et le referme avec Échap', async () => {
    store.hopitaux = [{ id: 2, acronyme: 'HSFA', nom: 'HSFA', actif: true }]
    const wrapper = await monter({ attachTo: document.body })
    const declencheur = wrapper.find('li button[aria-expanded]')

    expect(wrapper.find('li button:has(.fa-ban)').exists()).toBe(false)
    await declencheur.trigger('click')
    expect(declencheur.attributes('aria-expanded')).toBe('true')
    await wrapper.find('li button:has(.fa-ban)').trigger('keydown', { key: 'Escape' })

    expect(wrapper.find('li button:has(.fa-ban)').exists()).toBe(false)
    expect(document.activeElement).toBe(declencheur.element)
    wrapper.unmount()
  })

  it('sort un hôpital inactif de la liste principale et le range dans la section des inactifs', async () => {
    store.hopitaux = [
      { id: 1, acronyme: 'HDQ', nom: 'Hôtel-Dieu', actif: true },
      { id: 2, acronyme: 'HSFA', nom: 'Saint-François', actif: false },
    ]
    const wrapper = await monter()
    const section = wrapper.find('[data-test="hopitaux-inactifs"]')

    expect(wrapper.findAll('li button[aria-expanded]')).toHaveLength(1)
    expect(section.element.open).toBe(false)
    expect(section.text()).toContain('Saint-François')
    expect(section.findAll('li button')).toHaveLength(1)
    expect(section.find('button[aria-expanded]').exists()).toBe(false)
  })

  it.each([
    ['désactive un hôpital actif', true, (w) => w.find('li button[aria-expanded]').trigger('click').then(() => w.find('li button:has(.fa-ban)').trigger('click')), 'DESACTIVER', false],
    ['réactive un hôpital inactif depuis la section', false, (w) => w.find('[data-test="hopitaux-inactifs"] li button').trigger('click'), 'REACTIVER', true],
  ])('%s seulement après la double confirmation', async (_cas, actif, ouvrir, mot, attendu) => {
    const changer = vi.spyOn(store, 'changerActif').mockResolvedValue()
    store.hopitaux = [{ id: 2, acronyme: 'HSFA', nom: 'HSFA', actif }]
    const wrapper = await monter({ attachTo: document.body })
    const dialogue = () => document.body.querySelector('[role="alertdialog"]')

    await ouvrir(wrapper)
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()
    const saisie = dialogue().querySelector('input')
    saisie.value = mot
    saisie.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(changer).not.toHaveBeenCalled()
    dialogue().querySelectorAll('button')[1].click()
    await flushPromises()

    expect(changer).toHaveBeenCalledWith(2, attendu)
    expect(dialogue()).toBeNull()
    expect(document.activeElement).toBe(wrapper.find('[data-test="hopitaux-inactifs"] summary').element)
    wrapper.unmount()
  })

  describe('onglets du panneau de l’hôpital sélectionné', () => {
    const HSFA = { id: 2, acronyme: 'HSFA', nom: 'Saint-François', actif: true }

    async function selectionner() {
      vi.spyOn(store, 'selectionnerHopital').mockImplementation(async (hopital) => {
        store.hopitalSelectionne = hopital
      })
      const charger = vi.spyOn(useEtagesStore(), 'fetchEtagesByHospital').mockResolvedValue()
      store.hopitaux = [HSFA]
      const wrapper = await monter({ attachTo: document.body, global: { stubs: { RouterLink: true, EtageImageModal: true } } })
      await wrapper.find('li button[aria-pressed]').trigger('click')
      await flushPromises()
      return { wrapper, charger }
    }

    const onglets = (wrapper) => wrapper.findAll('[role="tablist"] [role="tab"]')
    const selectionnes = (wrapper) => onglets(wrapper).map((o) => o.attributes('aria-selected'))

    it('n’affiche pas d’onglets sans hôpital sélectionné', async () => {
      const wrapper = await monter()

      expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    })

    it('ouvre les emplacements, puis charge les étages de l’hôpital sélectionné dans le second onglet', async () => {
      const { wrapper, charger } = await selectionner()

      expect(selectionnes(wrapper)).toEqual(['true', 'false'])
      expect(wrapper.find('#panneau-emplacements[role="tabpanel"]').exists()).toBe(true)
      expect(charger).not.toHaveBeenCalled()

      await onglets(wrapper)[1].trigger('click')
      await flushPromises()

      expect(selectionnes(wrapper)).toEqual(['false', 'true'])
      expect(wrapper.find('#panneau-emplacements').exists()).toBe(false)
      expect(wrapper.find('#panneau-etages[role="tabpanel"]').attributes('aria-labelledby')).toBe(onglets(wrapper)[1].attributes('id'))
      expect(charger).toHaveBeenCalledWith(2, true)
      wrapper.unmount()
    })

    it.each([
      ['ArrowRight', 'Flèche droite'],
      ['ArrowLeft', 'Flèche gauche, en bouclant'],
    ])('passe à l’autre onglet et lui donne le focus avec %s (%s)', async (touche) => {
      const { wrapper } = await selectionner()

      await onglets(wrapper)[0].trigger('keydown', { key: touche })

      expect(selectionnes(wrapper)).toEqual(['false', 'true'])
      expect(onglets(wrapper).map((o) => o.attributes('tabindex'))).toEqual(['-1', '0'])
      expect(document.activeElement).toBe(onglets(wrapper)[1].element)
      wrapper.unmount()
    })
  })

  describe('modal d’ajout et de modification', () => {
    const CHUL = { id: 1, acronyme: 'CHUL', nom: 'CHUL', adresse: '2705 Boulevard Laurier', ville: 'Québec', province: 'QC', latitude: 46.7, longitude: -71.2 }

    async function monterAvecModal() {
      store.hopitaux = [CHUL]
      return monter({ attachTo: document.body, global: { stubs: { RouterLink: true, teleport: true } } })
    }

    const dialogue = (wrapper) => wrapper.find('[role="dialog"]')
    const ouvrirAjout = (wrapper) => wrapper.find('button:has(.fa-plus)').trigger('click')
    const ouvrirModification = async (wrapper) => {
      await wrapper.find('li button[aria-expanded]').trigger('click')
      await wrapper.find('li button:has(.fa-pen-to-square)').trigger('click')
    }

    it('ouvre un formulaire d’ajout vide', async () => {
      const wrapper = await monterAvecModal()

      await ouvrirAjout(wrapper)

      expect(dialogue(wrapper).find('#hopital-acronyme').element.value).toBe('')
      expect(dialogue(wrapper).find('#hopital-photo').exists()).toBe(true)
      wrapper.unmount()
    })

    it('ouvre la modification pré-remplie avec l’hôpital de la carte, sans sélectionner la carte', async () => {
      const selection = vi.spyOn(store, 'selectionnerHopital')
      const wrapper = await monterAvecModal()

      await ouvrirModification(wrapper)

      expect(dialogue(wrapper).find('#hopital-acronyme').element.value).toBe('CHUL')
      expect(dialogue(wrapper).find('#hopital-ville').element.value).toBe('Québec')
      expect(dialogue(wrapper).find('#hopital-photo').exists()).toBe(false)
      expect(selection).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('se ferme après une modification réussie', async () => {
      vi.spyOn(store, 'modifierHopital').mockResolvedValue({ ...CHUL, acronyme: 'CHUL' })
      const wrapper = await monterAvecModal()
      await ouvrirModification(wrapper)

      await dialogue(wrapper).find('form').trigger('submit')
      await flushPromises()

      expect(store.modifierHopital).toHaveBeenCalledOnce()
      expect(dialogue(wrapper).exists()).toBe(false)
      wrapper.unmount()
    })

    it('reste ouvert avec l’erreur quand l’enregistrement échoue', async () => {
      vi.spyOn(store, 'modifierHopital').mockImplementation(async () => {
        store.erreurEnvoi = "Un hôpital avec l'acronyme « HSFA » existe déjà"
        return null
      })
      const wrapper = await monterAvecModal()
      await ouvrirModification(wrapper)

      await dialogue(wrapper).find('form').trigger('submit')
      await flushPromises()

      expect(dialogue(wrapper).find('[role="alert"]').exists()).toBe(true)
      wrapper.unmount()
    })

    it.each([
      ['Annuler', (d) => d.find('form button[type="button"]').trigger('click')],
      ['Échap', (d) => d.find('#hopital-nom').trigger('keydown', { key: 'Escape' })],
    ])('se ferme avec %s sans rien envoyer', async (_touche, fermer) => {
      const ajouter = vi.spyOn(store, 'ajouterHopital')
      const wrapper = await monterAvecModal()
      await ouvrirAjout(wrapper)

      await fermer(dialogue(wrapper))

      expect(dialogue(wrapper).exists()).toBe(false)
      expect(ajouter).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('ne se ferme ni avec Échap ni avec Annuler pendant un envoi', async () => {
      const wrapper = await monterAvecModal()
      await ouvrirModification(wrapper)
      store.envoiEnCours = true

      await dialogue(wrapper).find('#hopital-nom').trigger('keydown', { key: 'Escape' })
      await dialogue(wrapper).find('form button[type="button"]').trigger('click')

      expect(dialogue(wrapper).exists()).toBe(true)
      wrapper.unmount()
    })

    it('n’affiche plus que « Fermer » quand l’hôpital est ajouté sans sa photo, sans second envoi possible', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:apercu')
      URL.revokeObjectURL = vi.fn()
      const ajouter = vi.spyOn(store, 'ajouterHopital').mockImplementation(async () => {
        store.erreurEnvoi = 'L’hôpital HX a été ajouté, mais pas sa photo.'
        return { id: 7, acronyme: 'HX', nom: 'HX' }
      })
      const wrapper = await monterAvecModal()
      await ouvrirAjout(wrapper)
      for (const [id, valeur] of Object.entries({ acronyme: 'HX', nom: 'HX', adresse: '1 rue A', ville: 'Québec', latitude: '46,8', longitude: '-71,2' })) {
        await dialogue(wrapper).find(`#hopital-${id}`).setValue(valeur)
      }
      const champPhoto = dialogue(wrapper).find('#hopital-photo')
      Object.defineProperty(champPhoto.element, 'files', { value: [new File(['x'], 'hx.png', { type: 'image/png' })], configurable: true })
      await champPhoto.trigger('change')

      await dialogue(wrapper).find('form').trigger('submit')
      await flushPromises()

      expect(ajouter).toHaveBeenCalledOnce()
      expect(dialogue(wrapper).find('form').exists()).toBe(false)
      await dialogue(wrapper).find('button').trigger('click')
      expect(dialogue(wrapper).exists()).toBe(false)
      delete URL.createObjectURL
      delete URL.revokeObjectURL
      wrapper.unmount()
    })
  })

  describe('photo d’un hôpital de la liste', () => {
    const HOPITAL = { id: 2, acronyme: 'HSFA', nom: 'HSFA', image_url: null }
    const AVEC_PHOTO = { ...HOPITAL, image_url: 'https://img/hsfa.png' }
    const photoPng = (taille = 3) => new File([new Uint8Array(taille)], 'hsfa.png', { type: 'image/png' })

    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:apercu')
      URL.revokeObjectURL = vi.fn()
    })

    afterEach(() => {
      delete URL.createObjectURL
      delete URL.revokeObjectURL
    })

    async function monterAvec(hopital = HOPITAL) {
      store.hopitaux = [hopital]
      return monter({ attachTo: document.body })
    }

    async function choisirPhoto(wrapper, fichier) {
      const selecteur = wrapper.find('li input[type="file"]')
      Object.defineProperty(selecteur.element, 'files', { value: [fichier], configurable: true })
      await selecteur.trigger('change')
    }

    const boutonEnregistrer = (wrapper) => wrapper.find('li form button[type="submit"]')
    const ouvrirMenu = (wrapper) => wrapper.find('li button[aria-expanded]').trigger('click')
    const boutonRetirer = (wrapper) => wrapper.find('li button:has(.fa-trash-can)')

    it('téléverse la photo choisie avec Enregistrer', async () => {
      const televerser = vi.spyOn(store, 'televerserPhoto').mockResolvedValue({ ...AVEC_PHOTO })
      const wrapper = await monterAvec()
      const photo = photoPng()
      await choisirPhoto(wrapper, photo)

      await wrapper.find('li form').trigger('submit')
      await flushPromises()

      expect(televerser).toHaveBeenCalledWith(2, photo)
      expect(boutonEnregistrer(wrapper).exists()).toBe(false)
      wrapper.unmount()
    })

    it('propose de se reconnecter si l’envoi échoue parce que la session a expiré', async () => {
      vi.spyOn(store, 'televerserPhoto').mockRejectedValue(Object.assign(new Error('Session expirée'), { status: 401 }))
      const wrapper = await monterAvec()
      await choisirPhoto(wrapper, photoPng())

      await wrapper.find('li form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('#photo-hopital-2-erreur button').exists()).toBe(true)
      wrapper.unmount()
    })

    it('n’envoie rien avec Annuler et revient à la vignette', async () => {
      const televerser = vi.spyOn(store, 'televerserPhoto')
      const wrapper = await monterAvec()
      await choisirPhoto(wrapper, photoPng())

      await wrapper.find('li form button[type="button"]').trigger('click')
      await flushPromises()

      expect(televerser).not.toHaveBeenCalled()
      expect(wrapper.find('#photo-hopital-2').exists()).toBe(true)
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:apercu')
      wrapper.unmount()
    })

    it('refuse un fichier invalide sans aperçu', async () => {
      const wrapper = await monterAvec()

      await choisirPhoto(wrapper, photoPng(4 * 1024 * 1024 + 1))

      expect(boutonEnregistrer(wrapper).exists()).toBe(false)
      wrapper.unmount()
    })

    it('demande une confirmation avant de retirer la photo', async () => {
      const retirer = vi.spyOn(store, 'retirerPhoto')
      const wrapper = await monterAvec(AVEC_PHOTO)

      await ouvrirMenu(wrapper)
      await boutonRetirer(wrapper).trigger('click')

      expect(document.body.querySelector('[role="alertdialog"]')).not.toBeNull()
      expect(retirer).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('retire la photo après la double confirmation', async () => {
      vi.spyOn(store, 'retirerPhoto').mockImplementation(async () => {
        store.hopitaux = [{ ...HOPITAL }]
        return { ...HOPITAL }
      })
      const wrapper = await monterAvec(AVEC_PHOTO)
      await ouvrirMenu(wrapper)
      await boutonRetirer(wrapper).trigger('click')
      await flushPromises()
      const dialogue = () => document.body.querySelector('[role="alertdialog"]')

      dialogue().querySelectorAll('button')[1].click()
      await flushPromises()
      const saisie = dialogue().querySelector('input')
      saisie.value = 'RETIRER'
      saisie.dispatchEvent(new Event('input'))
      await flushPromises()
      dialogue().querySelectorAll('button')[1].click()
      await flushPromises()

      expect(store.retirerPhoto).toHaveBeenCalledWith(2)
      wrapper.unmount()
    })

    it('n’offre pas de retrait pour un hôpital sans photo', async () => {
      const wrapper = await monterAvec()

      await ouvrirMenu(wrapper)
      expect(boutonRetirer(wrapper).exists()).toBe(false)
      wrapper.unmount()
    })
  })
})
