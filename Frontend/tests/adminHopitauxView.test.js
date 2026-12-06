// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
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

    await wrapper.find('li button[aria-pressed]').trigger('click')

    expect(selection).toHaveBeenCalledWith({ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' })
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
    const boutonRetirer = (wrapper) => wrapper.find('li button:has(.fa-trash-can)')

    it('ouvre directement le sélecteur de fichiers avec le bouton d’ajout', async () => {
      const wrapper = await monterAvec()
      const ouvrir = vi.spyOn(wrapper.find('li input[type="file"]').element, 'click').mockImplementation(() => {})

      await wrapper.find('#photo-hopital-2').trigger('click')

      expect(ouvrir).toHaveBeenCalledOnce()
      wrapper.unmount()
    })

    it('place le focus sur Enregistrer dès qu’une photo valide est choisie', async () => {
      const wrapper = await monterAvec()

      await choisirPhoto(wrapper, photoPng())
      await flushPromises()

      expect(document.activeElement).toBe(boutonEnregistrer(wrapper).element)
      wrapper.unmount()
    })

    it('téléverse la photo choisie avec Enregistrer puis rend le focus au bouton photo', async () => {
      const televerser = vi.spyOn(store, 'televerserPhoto').mockResolvedValue({ ...AVEC_PHOTO })
      const wrapper = await monterAvec()
      const photo = photoPng()
      await choisirPhoto(wrapper, photo)

      await wrapper.find('li form').trigger('submit')
      await flushPromises()

      expect(televerser).toHaveBeenCalledWith(2, photo)
      expect(boutonEnregistrer(wrapper).exists()).toBe(false)
      expect(document.activeElement.id).toBe('photo-hopital-2')
      wrapper.unmount()
    })

    it('garde l’aperçu et lie l’erreur au bouton si l’envoi échoue', async () => {
      vi.spyOn(store, 'televerserPhoto').mockRejectedValue(Object.assign(new Error('Session expirée'), { status: 401 }))
      const wrapper = await monterAvec()
      await choisirPhoto(wrapper, photoPng())

      await wrapper.find('li form').trigger('submit')
      await flushPromises()

      expect(boutonEnregistrer(wrapper).attributes('aria-describedby')).toBe('photo-hopital-2-erreur')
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

    it('refuse un fichier invalide sans aperçu et lie l’erreur au bouton d’ajout', async () => {
      const wrapper = await monterAvec()

      await choisirPhoto(wrapper, photoPng(4 * 1024 * 1024 + 1))

      expect(boutonEnregistrer(wrapper).exists()).toBe(false)
      expect(wrapper.find('#photo-hopital-2').attributes('aria-describedby')).toBe('photo-hopital-2-erreur')
      wrapper.unmount()
    })

    it('demande une confirmation avant de retirer la photo', async () => {
      const retirer = vi.spyOn(store, 'retirerPhoto')
      const wrapper = await monterAvec(AVEC_PHOTO)

      await boutonRetirer(wrapper).trigger('click')

      expect(document.body.querySelector('[role="alertdialog"]')).not.toBeNull()
      expect(retirer).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('rend le focus au bouton Retirer quand on ferme la confirmation sans retirer', async () => {
      const retirer = vi.spyOn(store, 'retirerPhoto')
      const wrapper = await monterAvec(AVEC_PHOTO)
      await boutonRetirer(wrapper).trigger('click')
      await flushPromises()

      document.body.querySelector('[role="alertdialog"] button').click()
      await flushPromises()

      expect(retirer).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(boutonRetirer(wrapper).element)
      wrapper.unmount()
    })

    it('remet le focus sur le bouton photo après un retrait confirmé', async () => {
      vi.spyOn(store, 'retirerPhoto').mockImplementation(async () => {
        store.hopitaux = [{ ...HOPITAL }]
        return { ...HOPITAL }
      })
      const wrapper = await monterAvec(AVEC_PHOTO)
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
      expect(document.activeElement.id).toBe('photo-hopital-2')
      wrapper.unmount()
    })

    it('n’offre pas de retrait pour un hôpital sans photo', async () => {
      const wrapper = await monterAvec()

      expect(boutonRetirer(wrapper).exists()).toBe(false)
      wrapper.unmount()
    })
  })
})
