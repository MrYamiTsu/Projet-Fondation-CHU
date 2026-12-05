// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import FormulaireHopital from '../src/components/FormulaireHopital.vue'
import { useHopitauxStore } from '../src/stores/hopitaux.js'
import { useAuthStore } from '../src/stores/auth.js'

const LOCALISATION = {
  adresseTrouvee: '10 rue de l’Espinay, Québec G1L3L5',
  latitude: 46.82751,
  longitude: -71.23669,
  codePostal: 'G1L 3L5',
  source: 'adresses-quebec',
}
let store

beforeEach(() => {
  setActivePinia(createPinia())
  store = useHopitauxStore()
  vi.spyOn(store, 'ajouterHopital').mockResolvedValue({ id: 7, acronyme: 'HX', nom: 'Hôpital X' })
})

async function monter() {
  const wrapper = mount(FormulaireHopital, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

async function remplir(wrapper, valeurs) {
  for (const [id, valeur] of Object.entries(valeurs)) {
    await wrapper.find(`#hopital-${id}`).setValue(valeur)
  }
}

const boutonLocaliser = (wrapper) => wrapper.findAll('button').find((b) => b.text() === 'Localiser')
const invalide = (wrapper, id) => wrapper.find(`#hopital-${id}`).attributes('aria-invalid')
const ADRESSE = { adresse: '10 Rue de l’Espinay', ville: 'Québec' }

describe('FormulaireHopital', () => {
  it('présélectionne le Québec et propose les 13 provinces et territoires', async () => {
    const wrapper = await monter()

    expect(wrapper.find('#hopital-province').element.value).toBe('QC')
    expect(wrapper.findAll('#hopital-province option')).toHaveLength(13)
  })

  it('n’envoie pas un formulaire invalide et place le focus sur le premier champ en erreur', async () => {
    const wrapper = await monter()

    await remplir(wrapper, { acronyme: '   ', 'code-postal': '123', latitude: '46,8' })
    await wrapper.find('form').trigger('submit')

    expect(store.ajouterHopital).not.toHaveBeenCalled()
    for (const id of ['acronyme', 'nom', 'adresse', 'ville', 'code-postal', 'longitude']) {
      expect(invalide(wrapper, id)).toBe('true')
    }
    expect(invalide(wrapper, 'latitude')).toBe('false')
    expect(document.activeElement.id).toBe('hopital-acronyme')
    wrapper.unmount()
  })

  it('envoie le formulaire complet puis le remet à zéro, province comprise', async () => {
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
    })
    expect(wrapper.find('#hopital-acronyme').element.value).toBe('')
    expect(wrapper.find('#hopital-latitude').element.value).toBe('')
    expect(wrapper.find('#hopital-province').element.value).toBe('QC')
  })

  it('garde la saisie si l’ajout échoue', async () => {
    store.ajouterHopital.mockResolvedValue(null)
    const wrapper = await monter()

    await remplir(wrapper, { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE })
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(store.ajouterHopital).toHaveBeenCalledOnce()
    expect(wrapper.find('#hopital-ville').element.value).toBe('Québec')
  })

  it('n’affiche aucune erreur de champ avant la première soumission', async () => {
    const wrapper = await monter()

    await wrapper.find('#hopital-acronyme').setValue('')

    expect(invalide(wrapper, 'acronyme')).toBe('false')
  })

  it('retire l’erreur d’un champ dès qu’il est corrigé, sans toucher aux autres', async () => {
    const wrapper = await monter()
    await wrapper.find('form').trigger('submit')

    await wrapper.find('#hopital-ville').setValue('Québec')

    expect(invalide(wrapper, 'ville')).toBe('false')
    expect(wrapper.find('#hopital-ville-erreur').exists()).toBe(false)
    expect(invalide(wrapper, 'nom')).toBe('true')
  })

  it('retire l’erreur « coordonnée manquante » dès que l’autre coordonnée est remplie', async () => {
    const wrapper = await monter()
    await wrapper.find('#hopital-latitude').setValue('46,8')
    await wrapper.find('form').trigger('submit')
    expect(invalide(wrapper, 'longitude')).toBe('true')

    await wrapper.find('#hopital-longitude').setValue('-71,2')

    expect(invalide(wrapper, 'longitude')).toBe('false')
  })

  it('localise l’adresse structurée et pré-remplit les coordonnées modifiables', async () => {
    const localiser = vi.spyOn(store, 'localiserAdresse').mockImplementation(async () => {
      store.localisation = LOCALISATION
    })
    const wrapper = await monter()

    await remplir(wrapper, ADRESSE)
    await boutonLocaliser(wrapper).trigger('click')
    await flushPromises()

    expect(localiser).toHaveBeenCalledWith(expect.objectContaining({ ...ADRESSE, province: 'QC' }))
    expect(wrapper.find('#hopital-latitude').element.value).toBe('46.82751')
    expect(wrapper.find('#hopital-longitude').element.value).toBe('-71.23669')
    expect(wrapper.find('a[href^="https://www.openstreetmap.org/"]').attributes('rel')).toContain('noopener')
  })

  it('pré-remplit le code postal trouvé quand le champ est vide', async () => {
    vi.spyOn(store, 'localiserAdresse').mockImplementation(async () => {
      store.localisation = LOCALISATION
    })
    const wrapper = await monter()

    await remplir(wrapper, ADRESSE)
    await boutonLocaliser(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.find('#hopital-code-postal').element.value).toBe('G1L 3L5')
  })

  it('ne remplace jamais un code postal saisi par l’administrateur', async () => {
    vi.spyOn(store, 'localiserAdresse').mockImplementation(async () => {
      store.localisation = LOCALISATION
    })
    const wrapper = await monter()

    await remplir(wrapper, { ...ADRESSE, 'code-postal': 'G1L 9Z9' })
    await boutonLocaliser(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.find('#hopital-code-postal').element.value).toBe('G1L 9Z9')
    expect(wrapper.find('#hopital-latitude').element.value).toBe('46.82751')
  })

  it('efface le code postal pré-rempli quand l’adresse change, et le garde s’il a été retouché', async () => {
    vi.spyOn(store, 'localiserAdresse').mockImplementation(async () => {
      store.localisation = LOCALISATION
    })
    const wrapper = await monter()
    await remplir(wrapper, ADRESSE)
    await boutonLocaliser(wrapper).trigger('click')
    await flushPromises()

    await wrapper.find('#hopital-ville').setValue('Lévis')
    expect(wrapper.find('#hopital-code-postal').element.value).toBe('')

    await boutonLocaliser(wrapper).trigger('click')
    await flushPromises()
    await wrapper.find('#hopital-code-postal').setValue('G1L 3L6')
    await wrapper.find('#hopital-adresse').setValue('12 Rue de l’Espinay')
    expect(wrapper.find('#hopital-code-postal').element.value).toBe('G1L 3L6')
    expect(wrapper.find('#hopital-latitude').element.value).toBe('')
  })

  it.each([
    ['adresses-quebec', 'Adresses Québec, MRNF'],
    ['openstreetmap', 'OpenStreetMap (via RNCan)'],
    ['rncan', 'Ressources naturelles Canada'],
  ])('crédite la source %s du résultat affiché', async (source, attribution) => {
    const wrapper = await monter()
    store.localisation = { ...LOCALISATION, source }
    await flushPromises()

    expect(wrapper.find('[aria-live="polite"]').text()).toContain(attribution)
  })

  it('efface les coordonnées trouvées quand l’adresse change, mais garde celles ajustées à la main', async () => {
    vi.spyOn(store, 'localiserAdresse').mockImplementation(async () => {
      store.localisation = LOCALISATION
    })
    const wrapper = await monter()
    await remplir(wrapper, ADRESSE)
    await boutonLocaliser(wrapper).trigger('click')
    await flushPromises()

    await wrapper.find('#hopital-ville').setValue('Lévis')
    expect(wrapper.find('#hopital-latitude').element.value).toBe('')
    expect(store.localisation).toBeNull()

    await remplir(wrapper, { latitude: '46,7', longitude: '-71,1' })
    await wrapper.find('#hopital-province').setValue('ON')
    expect(wrapper.find('#hopital-latitude').element.value).toBe('46,7')
  })

  it('ne localise pas une adresse incomplète et marque seulement les champs d’adresse fautifs', async () => {
    const localiser = vi.spyOn(store, 'localiserAdresse').mockResolvedValue()
    const wrapper = await monter()

    await wrapper.find('#hopital-adresse').setValue('10 Rue de l’Espinay')
    await boutonLocaliser(wrapper).trigger('click')

    expect(localiser).not.toHaveBeenCalled()
    expect(invalide(wrapper, 'ville')).toBe('true')
    expect(invalide(wrapper, 'adresse')).toBe('false')
    expect(invalide(wrapper, 'acronyme')).toBe('false')
  })

  it('affiche l’erreur de localisation dans une alerte', async () => {
    const wrapper = await monter()
    store.erreurLocalisation = 'Le service de localisation ne répond pas.'
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Le service de localisation ne répond pas.')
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
})
