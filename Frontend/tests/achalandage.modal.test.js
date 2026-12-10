/**
 * @vitest-environment jsdom
 */

import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AchalandageInfo from '../src/components/AchalandageInfo.vue'

describe('AchalandageInfo', () => {
  it('affiche les 8 niveaux sans exposer le facteur interne', () => {
    const wrapper = mount(AchalandageInfo, {
      props: {
        isOpen: true,
        currentLevel: 4,
      },
    })

    const levels = wrapper.findAll('[data-level-id]')
    expect(levels).toHaveLength(8)

    const text = wrapper.text()
    expect(text).not.toContain('0.25')
    expect(text).not.toContain('1.75')
  })

  it('émet close lors du clic sur le bouton fermer', async () => {
    const wrapper = mount(AchalandageInfo, {
      props: {
        isOpen: true,
        currentLevel: 2,
      },
    })

    await wrapper.find('button[aria-label="Fermer"]').trigger('click')
    expect(wrapper.emitted('close')).toBeTruthy()
  })
})
