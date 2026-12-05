// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AdminHopitauxView from '../src/views/AdminHopitauxView.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { useAuthStore } from '../src/stores/auth.js'

let store

beforeEach(() => {
  setActivePinia(createPinia())
  store = useHopitauxStore()
  vi.spyOn(store, 'fetchHopitaux').mockResolvedValue()
  vi.spyOn(store, 'ajouterHopital').mockResolvedValue({ id: 7, acronyme: 'HX', nom: 'Hôpital X' })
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

  it('n’envoie pas un formulaire invalide', async () => {
    const wrapper = await monter()

    await wrapper.find('#hopital-acronyme').setValue('   ')
    await wrapper.find('form').trigger('submit')

    expect(store.ajouterHopital).not.toHaveBeenCalled()
    expect(wrapper.find('#hopital-acronyme').attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('#hopital-nom').attributes('aria-invalid')).toBe('true')
  })

  it('envoie un formulaire valide puis le vide après succès', async () => {
    const wrapper = await monter()

    await wrapper.find('#hopital-acronyme').setValue('HX')
    await wrapper.find('#hopital-nom').setValue('Hôpital X')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(store.ajouterHopital).toHaveBeenCalledWith({ acronyme: 'HX', nom: 'Hôpital X' })
    expect(wrapper.find('#hopital-acronyme').element.value).toBe('')
    expect(wrapper.find('#hopital-nom').element.value).toBe('')
  })

  it('garde la saisie si l’ajout échoue', async () => {
    store.ajouterHopital.mockResolvedValue(null)
    const wrapper = await monter()

    await wrapper.find('#hopital-acronyme').setValue('HX')
    await wrapper.find('#hopital-nom').setValue('Hôpital X')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('#hopital-acronyme').element.value).toBe('HX')
  })

  it('n’affiche aucune erreur de champ avant la première soumission', async () => {
    const wrapper = await monter()

    await wrapper.find('#hopital-acronyme').setValue('')

    expect(wrapper.find('#hopital-acronyme').attributes('aria-invalid')).toBe('false')
  })

  it('retire l’erreur d’un champ dès qu’il est corrigé, sans toucher aux autres', async () => {
    const wrapper = await monter()
    await wrapper.find('form').trigger('submit')

    await wrapper.find('#hopital-acronyme').setValue('HX')

    expect(wrapper.find('#hopital-acronyme').attributes('aria-invalid')).toBe('false')
    expect(wrapper.find('#hopital-acronyme-erreur').exists()).toBe(false)
    expect(wrapper.find('#hopital-nom').attributes('aria-invalid')).toBe('true')
  })

  it('garde l’erreur d’un champ tant qu’il reste invalide', async () => {
    const wrapper = await monter()
    await wrapper.find('form').trigger('submit')

    await wrapper.find('#hopital-acronyme').setValue('A'.repeat(51))

    expect(wrapper.find('#hopital-acronyme').attributes('aria-invalid')).toBe('true')
  })

  it('ouvre la fenêtre de connexion quand la session a expiré', async () => {
    const auth = useAuthStore()
    const ouvrir = vi.spyOn(auth, 'openLogin')
    const wrapper = await monter()
    store.erreurAjout = 'Votre session a expiré.'
    store.reconnexionRequise = true
    await flushPromises()

    await wrapper.find('[role="alert"] button').trigger('click')

    expect(ouvrir).toHaveBeenCalledOnce()
  })

  it('ne propose pas de se reconnecter pour une autre erreur d’ajout', async () => {
    const wrapper = await monter()
    store.erreurAjout = 'Acronyme déjà pris'
    await flushPromises()

    expect(wrapper.find('[role="alert"] button').exists()).toBe(false)
  })

  it('charge les emplacements de l’hôpital cliqué', async () => {
    const selection = vi.spyOn(store, 'selectionnerHopital').mockResolvedValue()
    store.hopitaux = [{ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' }]
    const wrapper = await monter()

    await wrapper.find('li button').trigger('click')

    expect(selection).toHaveBeenCalledWith({ id: 2, acronyme: 'HSFA', nom: 'Hôpital Saint-François d’Assise' })
  })
})
