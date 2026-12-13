// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import GuideView from '../src/views/GuideView.vue'
import { USER_GUIDE_SECTIONS } from '../src/data/guideContent.js'

vi.mock('vue-router', () => ({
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
})

describe('GuideView', () => {
  it('affiche toutes les sections du guide utilisateur', () => {
    const wrapper = mountGuide()

    expect(wrapper.find('h1').text()).toBe("Guide d'utilisation")
    expect(wrapper.findAll('article')).toHaveLength(USER_GUIDE_SECTIONS.length)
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
