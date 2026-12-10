/**
 * @vitest-environment jsdom
 */

import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import Valuation from '../src/components/Valuation.vue'

describe('Valuation', () => {
  it("met à jour la valeur d'exemple lorsqu'on change la durée", async () => {
    const wrapper = mount(Valuation)

    expect(wrapper.text()).toContain('250')
    expect(wrapper.text()).toContain('$')

    const select = wrapper.find('#valuation-duration')
    await select.setValue('5')
    expect(wrapper.text()).toContain('95')

    await select.setValue('20')
    expect(wrapper.text()).toContain('315')
  })
})
