/**
 * @vitest-environment jsdom
 */

import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import Valuation from '../src/components/Valuation.vue'

describe('Valuation', () => {
  it('affiche les 4 étapes de la méthodologie de valorisation', () => {
    const wrapper = mount(Valuation)
    const text = wrapper.text()

    expect(text).toContain('Notre méthodologie de valorisation')
    expect(text).toContain('Achalandage réel')
    expect(text).toContain('Comparables de marché')
    expect(text).toContain('Paramètres financiers')
    expect(text).toContain('Valeur de visibilité')
  })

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
