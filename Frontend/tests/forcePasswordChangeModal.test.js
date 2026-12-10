// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ForcePasswordChangeModal from '../src/components/ForcePasswordChangeModal.vue'
import { useAuthStore } from '../src/stores/auth.js'

describe('ForcePasswordChangeModal', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('ne s’affiche pas si l’utilisateur n’a pas de mot de passe temporaire', () => {
    const auth = useAuthStore()
    auth.currentUser = { id: 1, email: 'jean@chu.ca', role: 'user', doit_changer_mdp: false }

    const wrapper = mount(ForcePasswordChangeModal, {
      global: { stubs: { Teleport: true } },
    })

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('bloque l’accès et exige deux mots de passe identiques d’au moins 8 caractères', async () => {
    const auth = useAuthStore()
    auth.currentUser = { id: 1, email: 'jean@chu.ca', role: 'user', doit_changer_mdp: true }
    const spy = vi.spyOn(auth, 'completeForcedPasswordChange').mockResolvedValue({ success: true })

    const wrapper = mount(ForcePasswordChangeModal, {
      global: { stubs: { Teleport: true } },
    })

    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)

    await wrapper.find('#force-new-password').setValue('MonMotDePasse123')
    await wrapper.find('#force-confirm-password').setValue('AutreMotDePasse')
    await wrapper.find('form').trigger('submit')

    expect(spy).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').text()).toContain('ne correspondent pas')

    await wrapper.find('#force-confirm-password').setValue('MonMotDePasse123')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(spy).toHaveBeenCalledWith('MonMotDePasse123', 'MonMotDePasse123')
  })
})
