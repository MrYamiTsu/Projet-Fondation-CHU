// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import GuideView from '../src/views/GuideView.vue'
import { useAuthStore } from '../src/stores/auth.js'
import { USER_GUIDE_SECTIONS, ADMIN_GUIDE_SECTIONS } from '../src/data/guideContent.js'

const route = vi.hoisted(() => ({ query: {}, hash: '', name: 'guide' }))
const replaceMock = vi.hoisted(() => vi.fn())

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push: vi.fn(), replace: replaceMock }),
  RouterLink: { template: '<a><slot /></a>' },
}))

function mountGuide() {
  return mount(GuideView, {
    global: {
      stubs: {
        RouterLink: { template: '<a><slot /></a>' },
      },
    },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  route.query = {}
  replaceMock.mockReset()
})

describe('GuideView', () => {
  it('affiche le guide utilisateur par défaut sans onglet administrateur pour un visiteur', () => {
    const wrapper = mountGuide()

    expect(wrapper.find('h1').text()).toBe("Guide d'utilisation")
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    expect(wrapper.findAll('article')).toHaveLength(USER_GUIDE_SECTIONS.length)
  })

  it('reste sur le guide utilisateur si un non-admin ouvre ?tab=admin', () => {
    route.query = { tab: 'admin' }
    const wrapper = mountGuide()

    expect(wrapper.find('h1').text()).toBe("Guide d'utilisation")
    expect(wrapper.findAll('article')).toHaveLength(USER_GUIDE_SECTIONS.length)
  })

  it('affiche le sélecteur et permet de basculer vers le guide administrateur pour un admin', async () => {
    const authStore = useAuthStore()
    authStore.currentUser = { id: 1, role: 'admin', email: 'admin@chu.qc.ca' }
    authStore.token = 'fake-token'

    const wrapper = mountGuide()
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs).toHaveLength(2)

    await tabs[1].trigger('click')

    expect(wrapper.find('h1').text()).toContain("Guide d'utilisation — Administrateur")
    expect(wrapper.findAll('article')).toHaveLength(ADMIN_GUIDE_SECTIONS.length)
    expect(replaceMock).toHaveBeenCalledWith({ name: 'guide', query: { tab: 'admin' } })
  })

  it('ouvre directement le guide administrateur quand un admin arrive avec ?tab=admin', () => {
    const authStore = useAuthStore()
    authStore.currentUser = { id: 1, role: 'admin', email: 'admin@chu.qc.ca' }
    authStore.token = 'fake-token'
    route.query = { tab: 'admin' }

    const wrapper = mountGuide()

    expect(wrapper.find('h1').text()).toContain("Guide d'utilisation — Administrateur")
    expect(wrapper.findAll('article')).toHaveLength(ADMIN_GUIDE_SECTIONS.length)
  })

  it('filtre les sections selon la recherche et affiche un état vide si aucun résultat', async () => {
    const wrapper = mountGuide()
    const searchInput = wrapper.find('input[type="search"]')

    await searchInput.setValue('temporaire')
    expect(wrapper.findAll('article').length).toBeGreaterThan(0)
    expect(wrapper.findAll('article').length).toBeLessThan(USER_GUIDE_SECTIONS.length)

    await searchInput.setValue('motcleintrouvablexyz')
    expect(wrapper.findAll('article')).toHaveLength(0)
    expect(wrapper.text()).toContain('Aucun résultat')
  })
})
