// @vitest-environment jsdom

import { afterEach, describe, it, expect, vi } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { useAffichageProgressif } from '../src/composables/useAffichageProgressif.js'
import AfficherPlus from '../src/components/AfficherPlus.vue'

const liste = (n) => Array.from({ length: n }, (_, i) => i)

describe('useAffichageProgressif', () => {
  it('affiche un lot puis ajoute un lot à chaque demande, sans dépasser la liste', () => {
    const { visibles, resteAfficher, afficherPlus } = useAffichageProgressif(ref(liste(25)), 10)
    expect(visibles.value).toHaveLength(10)
    afficherPlus()
    expect(visibles.value).toHaveLength(20)
    afficherPlus()
    expect(visibles.value).toHaveLength(25)
    expect(resteAfficher.value).toBe(false)
    afficherPlus()
    expect(visibles.value).toHaveLength(25)
  })

  it("n'a rien à ajouter quand la liste tient dans un lot", () => {
    const { visibles, resteAfficher } = useAffichageProgressif(ref(liste(5)), 10)
    expect(visibles.value).toHaveLength(5)
    expect(resteAfficher.value).toBe(false)
  })

  it('garde le nombre affiché quand la liste change', () => {
    const source = ref(liste(30))
    const { visibles, afficherPlus } = useAffichageProgressif(source, 10)
    afficherPlus()
    source.value = liste(40)
    expect(visibles.value).toHaveLength(20)
  })
})

describe('AfficherPlus', () => {
  afterEach(() => vi.unstubAllGlobals())

  function observateurSimule() {
    const instances = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(rappel) {
          this.rappel = rappel
          this.observe = vi.fn()
          this.unobserve = vi.fn()
          this.disconnect = vi.fn()
          instances.push(this)
        }
      },
    )
    return instances
  }

  it('ignore la zone hors écran, émet quand elle entre dans l’écran, puis la ré-observe', async () => {
    const instances = observateurSimule()
    const wrapper = mount(AfficherPlus)
    const [observateur] = instances

    observateur.rappel([{ isIntersecting: false }])
    expect(wrapper.emitted('afficher')).toBeUndefined()

    observateur.rappel([{ isIntersecting: true }])
    await flushPromises()
    expect(wrapper.emitted('afficher')).toHaveLength(1)
    expect(observateur.unobserve).toHaveBeenCalled()
    expect(observateur.observe).toHaveBeenCalledTimes(2)
  })

  it('se déconnecte au démontage', () => {
    const instances = observateurSimule()
    const wrapper = mount(AfficherPlus)
    wrapper.unmount()
    expect(instances[0].disconnect).toHaveBeenCalled()
  })

  it('reste utilisable au clic sans IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const wrapper = mount(AfficherPlus)
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('afficher')).toHaveLength(1)
  })
})
