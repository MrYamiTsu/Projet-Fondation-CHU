// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import NotFoundView from '../src/views/NotFoundView.vue'

const route = vi.hoisted(() => ({ fullPath: '/page-inexistante' }))
const backMock = vi.hoisted(() => vi.fn())
const pushMock = vi.hoisted(() => vi.fn())

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ back: backMock, push: pushMock }),
  RouterLink: { template: '<a :href="to"><slot /></a>', props: ['to'] },
}))

beforeEach(() => {
  route.fullPath = '/page-inexistante'
  backMock.mockReset()
  pushMock.mockReset()
})

describe('NotFoundView', () => {
  it("affiche l'erreur 404 et l'adresse demandée", () => {
    const wrapper = mount(NotFoundView)

    expect(wrapper.text()).toContain('Erreur 404')
    expect(wrapper.find('h1').text()).toBe('Page introuvable')
    expect(wrapper.text()).toContain('/page-inexistante')
  })

  it('propose un lien vers l’accueil et le guide d’utilisation', () => {
    const wrapper = mount(NotFoundView)
    const links = wrapper.findAll('a').map((a) => a.attributes('href'))

    expect(links).toContain('/')
    expect(links).toContain('/guide')
  })

  it('revient en arrière au clic sur Page précédente quand un historique existe', async () => {
    vi.spyOn(window.history, 'length', 'get').mockReturnValue(2)
    const wrapper = mount(NotFoundView)

    await wrapper.find('button').trigger('click')

    expect(backMock).toHaveBeenCalledTimes(1)
  })
})
