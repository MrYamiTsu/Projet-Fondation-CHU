// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import FormulaireHopital from '../src/components/FormulaireHopital.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { useAuthStore } from '../src/stores/auth.js'

let store

beforeEach(() => {
  setActivePinia(createPinia())
  store = useHopitauxStore()
  vi.spyOn(store, 'ajouterHopital').mockResolvedValue({ id: 7, acronyme: 'HX', nom: 'Hôpital X' })
})

async function monter(props = {}) {
  const wrapper = mount(FormulaireHopital, { attachTo: document.body, props })
  await flushPromises()
  return wrapper
}

async function remplir(wrapper, valeurs) {
  for (const [id, valeur] of Object.entries(valeurs)) {
    await wrapper.find(`#hopital-${id}`).setValue(valeur)
  }
}

async function choisirPhoto(wrapper, fichier) {
  const champ = wrapper.find('#hopital-photo')
  Object.defineProperty(champ.element, 'files', { value: [fichier], configurable: true })
  await champ.trigger('change')
}

const photoPng = (taille = 3) => new File([new Uint8Array(taille)], 'chul.png', { type: 'image/png' })
const COMPLET = { acronyme: 'HX', nom: 'Hôpital X', adresse: '10 Rue de l’Espinay', ville: 'Québec', latitude: '46,8', longitude: '-71,2' }

const ADRESSE = { adresse: '10 Rue de l’Espinay', ville: 'Québec' }

describe('FormulaireHopital', () => {
  it('envoie le formulaire complet puis signale l’hôpital ajouté', async () => {
    const wrapper = await monter()

    await remplir(wrapper, { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, 'code-postal': 'g1j0a4' })
    await wrapper.find('#hopital-province').setValue('ON')
    await remplir(wrapper, { latitude: '46,8', longitude: '-71,2' })
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(store.ajouterHopital).toHaveBeenCalledWith({
      acronyme: 'HX',
      nom: 'Hôpital X',
      ...ADRESSE,
      province: 'ON',
      code_postal: 'g1j0a4',
      latitude: '46,8',
      longitude: '-71,2',
      icone: '',
      nom_court: '',
      specialite: '',
      quartier: '',
    }, null)
    expect(wrapper.emitted('enregistre')).toEqual([[{ id: 7, acronyme: 'HX', nom: 'Hôpital X' }]])
    wrapper.unmount()
  })

  it('garde la saisie si l’ajout échoue', async () => {
    store.ajouterHopital.mockResolvedValue(null)
    const wrapper = await monter()

    await remplir(wrapper, { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, latitude: '46,8', longitude: '-71,2' })
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(store.ajouterHopital).toHaveBeenCalledOnce()
    expect(wrapper.find('#hopital-ville').element.value).toBe('Québec')
    expect(wrapper.emitted('enregistre')).toBeUndefined()
    wrapper.unmount()
  })

  it('n’envoie pas un formulaire sans coordonnées', async () => {
    const wrapper = await monter()

    await remplir(wrapper, { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })
    await wrapper.find('form').trigger('submit')

    expect(store.ajouterHopital).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('ouvre Google Maps dans un nouvel onglet sur l’adresse saisie', async () => {
    const wrapper = await monter()
    const lien = () => wrapper.find('a[href^="https://www.google.com/maps/"]')

    expect(lien().attributes('href')).toBe('https://www.google.com/maps/@?api=1&map_action=map')
    expect(lien().attributes('target')).toBe('_blank')
    expect(lien().attributes('rel')).toBe('noopener noreferrer')

    await remplir(wrapper, { ...ADRESSE, 'code-postal': 'G1L 3L5' })

    expect(lien().attributes('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=10%20Rue%20de%20l%E2%80%99Espinay%2C%20Qu%C3%A9bec%20(QC)%20G1L%203L5',
    )
  })

  it('retire l’erreur d’un champ dès qu’il est corrigé, sans toucher aux autres', async () => {
    const wrapper = await monter()
    await wrapper.find('form').trigger('submit')

    await wrapper.find('#hopital-ville').setValue('Québec')

    expect(wrapper.find('#hopital-ville-erreur').exists()).toBe(false)
    expect(wrapper.find('#hopital-nom-erreur').exists()).toBe(true)
  })

  it('signale une erreur sur un champ obligatoire vidé dès qu’on le quitte', async () => {
    const wrapper = await monter()

    await wrapper.find('#hopital-nom').trigger('blur')

    expect(wrapper.find('#hopital-nom-erreur').exists()).toBe(true)
    expect(wrapper.find('#hopital-ville-erreur').exists()).toBe(false)
    wrapper.unmount()
  })

  it('n’affiche pas l’erreur d’un envoi précédent en rouvrant le formulaire', async () => {
    store.erreurEnvoi = 'Acronyme déjà pris'

    const wrapper = await monter()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('annule sans rien envoyer', async () => {
    const wrapper = await monter()
    await remplir(wrapper, COMPLET)

    await wrapper.find('button[type="button"]').trigger('click')

    expect(wrapper.emitted('annuler')).toHaveLength(1)
    expect(store.ajouterHopital).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('ferme le formulaire puis ouvre la fenêtre de connexion quand la session a expiré', async () => {
    const auth = useAuthStore()
    const ouvrir = vi.spyOn(auth, 'openLogin')
    const wrapper = await monter()
    store.erreurEnvoi = 'Votre session a expiré.'
    store.reconnexionRequise = true
    await flushPromises()

    await wrapper.find('[role="alert"] button').trigger('click')

    expect(wrapper.emitted('annuler')).toHaveLength(1)
    expect(ouvrir).toHaveBeenCalledOnce()
  })

  it('ne propose pas de se reconnecter pour une autre erreur d’ajout', async () => {
    const wrapper = await monter()
    store.erreurEnvoi = 'Acronyme déjà pris'
    await flushPromises()

    expect(wrapper.find('[role="alert"] button').exists()).toBe(false)
  })

  describe('modification d’un hôpital', () => {
    const HOPITAL = {
      id: 3,
      acronyme: 'CHUL',
      nom: 'Centre hospitalier de l’Université Laval',
      adresse: '2705 Boulevard Laurier',
      ville: 'Québec',
      province: 'QC',
      code_postal: null,
      latitude: 46.7686,
      longitude: -71.2836,
      image_url: 'https://img/chul.png',
      icone: 'fa-solid fa-child-reaching',
      nom_court: 'CHUL',
      specialite: null,
      quartier: 'Sainte-Foy',
    }

    beforeEach(() => {
      vi.spyOn(store, 'modifierHopital').mockResolvedValue({ ...HOPITAL, nom: 'CHUL modifié' })
    })

    it('envoie les valeurs pré-remplies et modifiées à la modification de cet hôpital', async () => {
      const wrapper = await monter({ hopital: HOPITAL })

      await remplir(wrapper, { acronyme: 'CHU-L', nom: 'CHUL modifié', quartier: 'Saint-Sacrement' })
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(store.modifierHopital).toHaveBeenCalledWith(3, {
        acronyme: 'CHU-L',
        nom: 'CHUL modifié',
        adresse: '2705 Boulevard Laurier',
        ville: 'Québec',
        province: 'QC',
        code_postal: '',
        latitude: '46.7686',
        longitude: '-71.2836',
        icone: 'fa-solid fa-child-reaching',
        nom_court: 'CHUL',
        specialite: '',
        quartier: 'Saint-Sacrement',
      })
      expect(store.ajouterHopital).not.toHaveBeenCalled()
      expect(wrapper.emitted('enregistre')).toEqual([[{ ...HOPITAL, nom: 'CHUL modifié' }]])
      wrapper.unmount()
    })

    it('n’envoie pas une icône qui n’est pas un nom Font Awesome', async () => {
      const wrapper = await monter({ hopital: HOPITAL })

      await remplir(wrapper, { icone: 'fa-solid" onclick="x' })
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(store.modifierHopital).not.toHaveBeenCalled()
      expect(wrapper.find('#hopital-icone').attributes('aria-invalid')).toBe('true')
      wrapper.unmount()
    })

    it('reste ouvert si la modification échoue', async () => {
      store.modifierHopital.mockResolvedValue(null)
      const wrapper = await monter({ hopital: HOPITAL })

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.emitted('enregistre')).toBeUndefined()
      wrapper.unmount()
    })
  })

  describe('photo facultative', () => {
    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:apercu')
      URL.revokeObjectURL = vi.fn()
    })

    afterEach(() => {
      delete URL.createObjectURL
      delete URL.revokeObjectURL
    })

    it('envoie la photo choisie avec l’hôpital', async () => {
      const wrapper = await monter()
      const photo = photoPng()

      await remplir(wrapper, COMPLET)
      await choisirPhoto(wrapper, photo)
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(store.ajouterHopital.mock.calls[0][1]).toBe(photo)
      wrapper.unmount()
    })

    it('vide la sélection avec Retirer, sans rien envoyer', async () => {
      const wrapper = await monter()
      await choisirPhoto(wrapper, photoPng())
      const [, retirer] = wrapper.findAll('#hopital-photo ~ div button')

      await retirer.trigger('click')
      await flushPromises()

      expect(wrapper.find('img').exists()).toBe(false)
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:apercu')
      expect(store.ajouterHopital).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('permet de retirer une photo invalide puis d’ajouter l’hôpital sans photo', async () => {
      const wrapper = await monter()
      await remplir(wrapper, COMPLET)
      await choisirPhoto(wrapper, new File(['x'], 'plan.gif', { type: 'image/gif' }))

      await wrapper.find('#hopital-photo-erreur + button').trigger('click')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('#hopital-photo').element.value).toBe('')
      expect(store.ajouterHopital).toHaveBeenCalledOnce()
      expect(store.ajouterHopital.mock.calls[0][1]).toBeNull()
      wrapper.unmount()
    })

    it('rouvre le sélecteur de fichiers avec Changer', async () => {
      const wrapper = await monter()
      await choisirPhoto(wrapper, photoPng())
      const ouvrir = vi.spyOn(wrapper.find('#hopital-photo').element, 'click').mockImplementation(() => {})

      await wrapper.findAll('#hopital-photo ~ div button')[0].trigger('click')

      expect(ouvrir).toHaveBeenCalledOnce()
      wrapper.unmount()
    })

    it('n’envoie rien avec une photo d’un type non accepté', async () => {
      const wrapper = await monter()

      await remplir(wrapper, COMPLET)
      await choisirPhoto(wrapper, new File(['x'], 'plan.gif', { type: 'image/gif' }))
      await wrapper.find('form').trigger('submit')

      expect(store.ajouterHopital).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })
})
