<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isVisible"
        role="dialog"
        aria-modal="true"
        aria-labelledby="force-pwd-title"
        aria-describedby="force-pwd-desc"
        class="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      >
        <div class="w-full max-w-md rounded-2xl bg-white shadow-2xl shadow-slate-950/25 border border-slate-200/90 overflow-hidden">
          <!-- En-tête institutionnel Fondation CHU -->
          <div class="h-1 w-full bg-fchu-espoir"></div>
          <div class="bg-fchu-paisible px-6 py-5 text-white">
            <div class="flex items-start gap-3.5">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/15 text-fchu-espoir">
                <i class="fa-solid fa-lock text-sm" aria-hidden="true"></i>
              </div>
              <div class="min-w-0">
                <p class="text-[11px] font-semibold uppercase tracking-wider text-fchu-espoir/90">
                  Sécurité du compte
                </p>
                <h2 id="force-pwd-title" class="mt-0.5 text-base font-bold leading-snug text-white">
                  Définir votre nouveau mot de passe
                </h2>
                <p v-if="userEmail" class="mt-1 truncate text-xs text-white/70">
                  {{ userEmail }}
                </p>
              </div>
            </div>
          </div>

          <!-- Corps du formulaire -->
          <div class="p-6 space-y-5">
            <p id="force-pwd-desc" class="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
              Votre accès utilise actuellement un mot de passe temporaire. Choisissez un mot de passe personnel pour sécuriser votre compte et continuer.
            </p>

            <form @submit.prevent="submit" class="space-y-4">
              <!-- Nouveau mot de passe -->
              <div class="space-y-1.5">
                <label for="force-new-password" class="block text-xs font-semibold text-slate-700">
                  Nouveau mot de passe
                </label>
                <div class="relative">
                  <input
                    id="force-new-password"
                    v-model="newPassword"
                    :type="showNewPassword ? 'text' : 'password'"
                    autocomplete="new-password"
                    required
                    minlength="8"
                    placeholder="Minimum 8 caractères"
                    class="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:bg-white focus:border-fchu-paisible focus:ring-2 focus:ring-fchu-paisible/15"
                  />
                  <button
                    type="button"
                    :aria-label="showNewPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
                    @click="showNewPassword = !showNewPassword"
                    class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer px-1"
                  >
                    <i :class="showNewPassword ? 'fa-regular fa-eye-slash text-xs' : 'fa-regular fa-eye text-xs'" aria-hidden="true"></i>
                  </button>
                </div>

                <!-- Indicateur de robustesse -->
                <div v-if="newPassword.length > 0" class="pt-1 space-y-1.5">
                  <div class="flex items-center justify-between text-[11px]">
                    <span class="text-slate-500">Robustesse</span>
                    <span class="font-semibold" :class="strengthMeta.textClass">
                      {{ strengthMeta.label }}
                    </span>
                  </div>
                  <div class="grid grid-cols-4 gap-1.5">
                    <div
                      v-for="step in 4"
                      :key="step"
                      class="h-1.5 rounded-full transition-colors duration-200"
                      :class="step <= strengthScore ? strengthMeta.barClass : 'bg-slate-200'"
                    ></div>
                  </div>
                </div>
              </div>

              <!-- Confirmation -->
              <div class="space-y-1.5">
                <label for="force-confirm-password" class="block text-xs font-semibold text-slate-700">
                  Confirmer le nouveau mot de passe
                </label>
                <div class="relative">
                  <input
                    id="force-confirm-password"
                    v-model="confirmPassword"
                    :type="showConfirmPassword ? 'text' : 'password'"
                    autocomplete="new-password"
                    required
                    minlength="8"
                    placeholder="Répétez votre nouveau mot de passe"
                    class="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:bg-white focus:ring-2"
                    :class="
                      confirmPassword.length > 0 && !passwordsMatch
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                        : 'border-slate-300 focus:border-fchu-paisible focus:ring-fchu-paisible/15'
                    "
                  />
                  <button
                    type="button"
                    :aria-label="showConfirmPassword ? 'Masquer la confirmation' : 'Afficher la confirmation'"
                    @click="showConfirmPassword = !showConfirmPassword"
                    class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer px-1"
                  >
                    <i :class="showConfirmPassword ? 'fa-regular fa-eye-slash text-xs' : 'fa-regular fa-eye text-xs'" aria-hidden="true"></i>
                  </button>
                </div>
              </div>

              <!-- Critères en temps réel -->
              <ul class="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-0.5 text-[11px]">
                <li class="flex items-center gap-1.5" :class="hasMinLength ? 'text-emerald-700' : 'text-slate-500'">
                  <i :class="hasMinLength ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-regular fa-circle text-slate-300'" aria-hidden="true"></i>
                  <span>8 caractères min.</span>
                </li>
                <li class="flex items-center gap-1.5" :class="passwordsMatch ? 'text-emerald-700' : 'text-slate-500'">
                  <i :class="passwordsMatch ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-regular fa-circle text-slate-300'" aria-hidden="true"></i>
                  <span>Mots de passe identiques</span>
                </li>
                <li class="flex items-center gap-1.5" :class="hasUppercase ? 'text-emerald-700' : 'text-slate-400'">
                  <i :class="hasUppercase ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-regular fa-circle text-slate-300'" aria-hidden="true"></i>
                  <span>Une majuscule</span>
                </li>
                <li class="flex items-center gap-1.5" :class="hasDigit ? 'text-emerald-700' : 'text-slate-400'">
                  <i :class="hasDigit ? 'fa-solid fa-circle-check text-emerald-600' : 'fa-regular fa-circle text-slate-300'" aria-hidden="true"></i>
                  <span>Un chiffre</span>
                </li>
              </ul>

              <p
                v-if="errorMessage"
                role="alert"
                class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                <i class="fa-solid fa-circle-exclamation mt-0.5 shrink-0" aria-hidden="true"></i>
                <span>{{ errorMessage }}</span>
              </p>

              <!-- Actions -->
              <div class="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  :disabled="isSubmitting"
                  @click="handleLogout"
                  class="px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Se déconnecter
                </button>
                <button
                  type="submit"
                  :disabled="isSubmitting"
                  class="px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-fchu-paisible hover:bg-fchu-paisible-dark shadow-xs transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <i v-if="isSubmitting" class="fa-solid fa-circle-notch fa-spin text-[11px]" aria-hidden="true"></i>
                  <span>{{ isSubmitting ? 'Enregistrement…' : 'Enregistrer et continuer' }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useAuthStore } from '../stores/auth.js'
import { useToastStore } from '../stores/toast.js'

const authStore = useAuthStore()
const toastStore = useToastStore()

const isVisible = computed(() => authStore.isAuthenticated && authStore.mustChangePassword)
const userEmail = computed(() => authStore.currentUser?.email || '')

const newPassword = ref('')
const confirmPassword = ref('')
const showNewPassword = ref(false)
const showConfirmPassword = ref(false)
const isSubmitting = ref(false)
const errorMessage = ref('')

const hasMinLength = computed(() => newPassword.value.length >= 8)
const hasUppercase = computed(() => /[A-Z]/.test(newPassword.value))
const hasDigit = computed(() => /\d/.test(newPassword.value))
const hasSymbolOrLong = computed(() => /[^A-Za-z0-9]/.test(newPassword.value) || newPassword.value.length >= 12)
const passwordsMatch = computed(
  () => confirmPassword.value.length > 0 && newPassword.value === confirmPassword.value,
)

const strengthScore = computed(() => {
  if (!newPassword.value) return 0
  let score = 0
  if (hasMinLength.value) score += 1
  if (hasUppercase.value) score += 1
  if (hasDigit.value) score += 1
  if (hasSymbolOrLong.value) score += 1
  return Math.max(1, score)
})

const strengthMeta = computed(() => {
  if (strengthScore.value <= 1) {
    return { label: 'Faible', barClass: 'bg-red-500', textClass: 'text-red-600' }
  }
  if (strengthScore.value === 2) {
    return { label: 'Moyen', barClass: 'bg-amber-500', textClass: 'text-amber-700' }
  }
  if (strengthScore.value === 3) {
    return { label: 'Bon', barClass: 'bg-fchu-paisible', textClass: 'text-fchu-paisible' }
  }
  return { label: 'Fort', barClass: 'bg-emerald-600', textClass: 'text-emerald-700' }
})

watch(isVisible, (visible) => {
  if (visible) {
    newPassword.value = ''
    confirmPassword.value = ''
    errorMessage.value = ''
    showNewPassword.value = false
    showConfirmPassword.value = false
  }
})

async function submit() {
  errorMessage.value = ''

  if (!hasMinLength.value) {
    errorMessage.value = 'Le nouveau mot de passe doit contenir au moins 8 caractères.'
    return
  }

  if (newPassword.value !== confirmPassword.value) {
    errorMessage.value = 'Les mots de passe ne correspondent pas.'
    return
  }

  isSubmitting.value = true
  try {
    const res = await authStore.completeForcedPasswordChange(newPassword.value, confirmPassword.value)
    if (!res.success) {
      errorMessage.value = res.message || 'Impossible de modifier le mot de passe.'
      return
    }
    toastStore.show('Votre nouveau mot de passe a été enregistré.')
  } finally {
    isSubmitting.value = false
  }
}

function handleLogout() {
  authStore.logout()
}
</script>
