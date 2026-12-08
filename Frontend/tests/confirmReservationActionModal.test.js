/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ConfirmReservationActionModal from '../src/components/ConfirmReservationActionModal.vue'

describe('ConfirmReservationActionModal', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('affiche les détails et le compte à rebours de 20 secondes pour une confirmation', () => {
    const wrapper = mount(ConfirmReservationActionModal, {
      props: {
        isOpen: true,
        action: 'confirm',
        itemName: 'Réservation n° 3',
        itemDetails: 'Sophie Martin • Emplacement n° 4',
        periodText: 'Du 01/06/2026 au 31/05/2027',
        onConfirm: vi.fn(),
      },
      global: { stubs: { Teleport: true } },
    })

    expect(wrapper.text()).toContain('Confirmer cette réservation ?')
    expect(wrapper.text()).toContain('Réservation n° 3')
    expect(wrapper.text()).toContain('Fermeture dans 20 s')
    expect(wrapper.text()).toContain('Oui, confirmer')
  })

  it('se ferme automatiquement après 20 secondes', async () => {
    const wrapper = mount(ConfirmReservationActionModal, {
      props: {
        isOpen: true,
        action: 'cancel',
        itemName: 'Réservation n° 6',
        onConfirm: vi.fn(),
      },
      global: { stubs: { Teleport: true } },
    })

    expect(wrapper.text()).toContain('Fermeture dans 20 s')

    vi.advanceTimersByTime(10000)
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Fermeture dans 10 s')
    expect(wrapper.emitted('close')).toBeFalsy()

    vi.advanceTimersByTime(10000)
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toBeTruthy()
  })

  it('exécute onConfirm et ferme la modale au clic sur le bouton de validation', async () => {
    const onConfirm = vi.fn().mockResolvedValue()
    const wrapper = mount(ConfirmReservationActionModal, {
      props: {
        isOpen: true,
        action: 'confirm',
        itemName: 'Réservation n° 3',
        onConfirm,
      },
      global: { stubs: { Teleport: true } },
    })

    const confirmBtn = wrapper.findAll('button').find((b) => b.text().includes('Oui, confirmer'))
    await confirmBtn.trigger('click')
    await Promise.resolve()

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('confirmed')).toBeTruthy()
    expect(wrapper.emitted('close')).toBeTruthy()
  })
})
