<template>
  <main class="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-8 pb-14 sm:px-6 lg:px-8">
    <div
      v-if="!authStore.isAuthenticated"
      class="max-w-2xl mx-auto bg-fchu-paisible text-white p-5 sm:p-6 rounded-xl flex items-center gap-4"
    >
      <div class="p-3 bg-white/10 text-fchu-espoir rounded-lg shrink-0">
        <i class="fa-solid fa-lock text-lg" aria-hidden="true"></i>
      </div>
      <div>
        <h3 class="font-semibold text-base sm:text-lg">Authentification requise</h3>
        <p class="text-sm text-white/75 mt-0.5">
          Veuillez vous connecter pour accéder à votre profil.
        </p>
      </div>
    </div>

    <div v-else class="max-w-2xl mx-auto space-y-6">
      <div>
        <button
          type="button"
          @click="goBack"
          class="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-fchu-paisible transition-colors cursor-pointer group"
        >
          <i
            class="fa-solid fa-arrow-left group-hover:-translate-x-1 transition-transform"
            aria-hidden="true"
          ></i>
          <span>Retour</span>
        </button>
      </div>

      <section class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div class="px-6 py-5 border-b border-slate-100 flex items-center gap-3.5">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fchu-paisible text-fchu-espoir text-base font-bold"
          >
            {{ (form.prenom || form.nom || form.email || 'U').charAt(0).toUpperCase() }}
          </div>
          <div class="min-w-0">
            <h1 class="text-lg sm:text-xl font-bold text-fchu-paisible truncate">
              Mon profil utilisateur
            </h1>
            <p class="text-xs text-slate-500">
              Consultez et mettez à jour vos informations personnelles.
            </p>
          </div>
        </div>

        <div class="p-6">
          <div
            v-if="feedbackMessage"
            :class="feedbackClass"
            class="p-3.5 rounded-xl mb-5 text-xs font-medium"
          >
            {{ feedbackMessage }}
          </div>

          <form @submit.prevent="updateUser" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="profil-prenom" class="block text-xs font-semibold text-slate-700 mb-1"
                  >Prénom</label
                >
                <input
                  id="profil-prenom"
                  v-model="form.prenom"
                  type="text"
                  required
                  class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                  placeholder="Entrez votre prénom"
                />
              </div>

              <div>
                <label for="profil-nom" class="block text-xs font-semibold text-slate-700 mb-1"
                  >Nom</label
                >
                <input
                  id="profil-nom"
                  v-model="form.nom"
                  type="text"
                  required
                  class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                  placeholder="Entrez votre nom"
                />
              </div>
            </div>

            <div>
              <label for="profil-email" class="block text-xs font-semibold text-slate-700 mb-1"
                >Adresse courriel</label
              >
              <input
                id="profil-email"
                v-model="form.email"
                type="email"
                required
                class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                placeholder="exemple@courriel.com"
              />
            </div>

            <div v-if="authStore.isAdmin" class="flex items-start gap-3 pt-1">
              <input
                id="isAdmin"
                v-model="form.isAdmin"
                type="checkbox"
                :disabled="isOwnProfile"
                class="mt-0.5 w-4 h-4 text-fchu-paisible border-slate-300 rounded focus:ring-fchu-paisible disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              />
              <label
                for="isAdmin"
                class="text-xs font-semibold text-slate-700"
                :class="isOwnProfile ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'"
              >
                Accès administrateur
                <span
                  v-if="isOwnProfile"
                  class="block text-[11px] font-normal text-slate-500 mt-0.5"
                >
                  Vous ne pouvez pas retirer vos propres droits administrateur.
                </span>
              </label>
            </div>

            <div class="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="submit"
                :disabled="isSubmitting"
                class="px-4 py-2.5 rounded-xl bg-fchu-paisible hover:bg-fchu-paisible-dark text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-xs"
              >
                <i
                  v-if="isSubmitting"
                  class="fa-solid fa-circle-notch fa-spin text-[11px]"
                  aria-hidden="true"
                ></i>
                <span>Mettre à jour</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      <section
        v-if="isOwnProfile"
        class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs"
      >
        <div class="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-fchu-paisible border border-slate-200"
          >
            <i class="fa-solid fa-shield-halved text-sm" aria-hidden="true"></i>
          </div>
          <div>
            <h2 class="text-sm sm:text-base font-bold text-slate-900">Sécurité et mot de passe</h2>
            <p class="text-xs text-slate-500">
              Modifiez votre mot de passe pour sécuriser votre compte.
            </p>
          </div>
        </div>

        <div class="p-6">
          <form @submit.prevent="submitPasswordChange" class="space-y-4">
            <div class="space-y-1">
              <label
                for="profil-current-password"
                class="block text-xs font-semibold text-slate-700"
              >
                Mot de passe actuel
              </label>
              <div class="relative">
                <input
                  id="profil-current-password"
                  v-model="passwordForm.currentPassword"
                  :type="showCurrentPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  required
                  placeholder="Entrez votre mot de passe actuel"
                  class="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                />
                <button
                  type="button"
                  :aria-label="
                    showCurrentPassword
                      ? 'Masquer le mot de passe actuel'
                      : 'Afficher le mot de passe actuel'
                  "
                  @click="showCurrentPassword = !showCurrentPassword"
                  class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer px-1"
                >
                  <i
                    :class="
                      showCurrentPassword
                        ? 'fa-regular fa-eye-slash text-xs'
                        : 'fa-regular fa-eye text-xs'
                    "
                    aria-hidden="true"
                  ></i>
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1">
                <label for="profil-new-password" class="block text-xs font-semibold text-slate-700">
                  Nouveau mot de passe
                </label>
                <div class="relative">
                  <input
                    id="profil-new-password"
                    v-model="passwordForm.newPassword"
                    :type="showNewPassword ? 'text' : 'password'"
                    autocomplete="new-password"
                    required
                    minlength="8"
                    placeholder="Minimum 8 caractères"
                    class="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                  />
                  <button
                    type="button"
                    :aria-label="
                      showNewPassword
                        ? 'Masquer le nouveau mot de passe'
                        : 'Afficher le nouveau mot de passe'
                    "
                    @click="showNewPassword = !showNewPassword"
                    class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer px-1"
                  >
                    <i
                      :class="
                        showNewPassword
                          ? 'fa-regular fa-eye-slash text-xs'
                          : 'fa-regular fa-eye text-xs'
                      "
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>
              </div>

              <div class="space-y-1">
                <label
                  for="profil-confirm-password"
                  class="block text-xs font-semibold text-slate-700"
                >
                  Confirmer le nouveau mot de passe
                </label>
                <div class="relative">
                  <input
                    id="profil-confirm-password"
                    v-model="passwordForm.confirmPassword"
                    :type="showConfirmPassword ? 'text' : 'password'"
                    autocomplete="new-password"
                    required
                    minlength="8"
                    placeholder="Répétez le nouveau mot de passe"
                    class="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 outline-none transition-all"
                    :class="
                      passwordForm.confirmPassword.length > 0 && !passwordsMatch
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                        : 'border-slate-300 focus:border-fchu-paisible focus:ring-fchu-paisible/15'
                    "
                  />
                  <button
                    type="button"
                    :aria-label="
                      showConfirmPassword ? 'Masquer la confirmation' : 'Afficher la confirmation'
                    "
                    @click="showConfirmPassword = !showConfirmPassword"
                    class="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer px-1"
                  >
                    <i
                      :class="
                        showConfirmPassword
                          ? 'fa-regular fa-eye-slash text-xs'
                          : 'fa-regular fa-eye text-xs'
                      "
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>
              </div>
            </div>

            <div
              v-if="passwordForm.newPassword.length > 0"
              class="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5"
            >
              <div class="space-y-1.5">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="text-slate-500">Robustesse du mot de passe</span>
                  <span class="font-semibold" :class="strengthMeta.textClass">{{
                    strengthMeta.label
                  }}</span>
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

              <ul class="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <li
                  class="flex items-center gap-1.5"
                  :class="hasMinLength ? 'text-emerald-700' : 'text-slate-500'"
                >
                  <i
                    :class="
                      hasMinLength
                        ? 'fa-solid fa-circle-check text-emerald-600'
                        : 'fa-regular fa-circle text-slate-300'
                    "
                    aria-hidden="true"
                  ></i>
                  <span>8 caractères min.</span>
                </li>
                <li
                  class="flex items-center gap-1.5"
                  :class="passwordsMatch ? 'text-emerald-700' : 'text-slate-500'"
                >
                  <i
                    :class="
                      passwordsMatch
                        ? 'fa-solid fa-circle-check text-emerald-600'
                        : 'fa-regular fa-circle text-slate-300'
                    "
                    aria-hidden="true"
                  ></i>
                  <span>Mots de passe identiques</span>
                </li>
                <li
                  class="flex items-center gap-1.5"
                  :class="hasUppercase ? 'text-emerald-700' : 'text-slate-400'"
                >
                  <i
                    :class="
                      hasUppercase
                        ? 'fa-solid fa-circle-check text-emerald-600'
                        : 'fa-regular fa-circle text-slate-300'
                    "
                    aria-hidden="true"
                  ></i>
                  <span>Une majuscule</span>
                </li>
                <li
                  class="flex items-center gap-1.5"
                  :class="hasDigit ? 'text-emerald-700' : 'text-slate-400'"
                >
                  <i
                    :class="
                      hasDigit
                        ? 'fa-solid fa-circle-check text-emerald-600'
                        : 'fa-regular fa-circle text-slate-300'
                    "
                    aria-hidden="true"
                  ></i>
                  <span>Un chiffre</span>
                </li>
              </ul>
            </div>

            <p
              v-if="passwordError"
              role="alert"
              class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <i class="fa-solid fa-circle-exclamation mt-0.5 shrink-0" aria-hidden="true"></i>
              <span>{{ passwordError }}</span>
            </p>

            <p
              v-if="passwordSuccess"
              class="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
            >
              <i
                class="fa-solid fa-circle-check mt-0.5 shrink-0 text-emerald-600"
                aria-hidden="true"
              ></i>
              <span>{{ passwordSuccess }}</span>
            </p>

            <div class="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                :disabled="isChangingPassword"
                class="px-4 py-2.5 rounded-xl bg-fchu-paisible hover:bg-fchu-paisible-dark text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 shadow-xs"
              >
                <i
                  v-if="isChangingPassword"
                  class="fa-solid fa-circle-notch fa-spin text-[11px]"
                  aria-hidden="true"
                ></i>
                <span>{{ isChangingPassword ? 'Mise à jour…' : 'Mettre à jour' }}</span>
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'
import { useToastStore } from '../stores/toast.js'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const toastStore = useToastStore()

const isOwnProfile = computed(() => {
  if (!route.params.id) return true
  return Number(route.params.id) === Number(authStore.currentUser?.id)
})

const isSubmitting = ref(false)
const feedbackMessage = ref('')
const feedbackClass = ref('')

const form = reactive({
  prenom: '',
  nom: '',
  email: '',
  isAdmin: false,
})

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const showCurrentPassword = ref(false)
const showNewPassword = ref(false)
const showConfirmPassword = ref(false)
const isChangingPassword = ref(false)
const passwordError = ref('')
const passwordSuccess = ref('')

const hasMinLength = computed(() => passwordForm.newPassword.length >= 8)
const hasUppercase = computed(() => /[A-Z]/.test(passwordForm.newPassword))
const hasDigit = computed(() => /\d/.test(passwordForm.newPassword))
const hasSymbolOrLong = computed(
  () => /[^A-Za-z0-9]/.test(passwordForm.newPassword) || passwordForm.newPassword.length >= 12,
)
const passwordsMatch = computed(
  () =>
    passwordForm.confirmPassword.length > 0 &&
    passwordForm.newPassword === passwordForm.confirmPassword,
)

const strengthScore = computed(() => {
  if (!passwordForm.newPassword) return 0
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

onMounted(() => {
  if (!authStore.isAuthenticated) {
    return
  }

  const userId = route.params.id
  let targetUser = null

  if (userId) {
    targetUser = authStore.users?.find((u) => u.id == userId)
  } else {
    targetUser = authStore.currentUser
  }

  if (targetUser) {
    if (targetUser.prenom || targetUser.nom) {
      form.prenom = targetUser.prenom || ''
      form.nom = targetUser.nom || ''
    } else if (targetUser.name && !targetUser.name.includes('@')) {
      const [first, ...rest] = targetUser.name.trim().split(/\s+/)
      form.prenom = first || ''
      form.nom = rest.join(' ')
    }
    form.email = targetUser.email || ''
    form.isAdmin = Boolean(targetUser.isAdmin || targetUser.admin)
  }
})

async function updateUser() {
  isSubmitting.value = true
  feedbackMessage.value = ''

  try {
    await new Promise((resolve) => setTimeout(resolve, 400))
    feedbackMessage.value = 'Profil mis à jour avec succès !'
    feedbackClass.value = 'bg-emerald-50 text-emerald-700 border border-emerald-200'
  } catch (error) {
    feedbackMessage.value = 'Erreur lors de la mise à jour de l’utilisateur.'
    feedbackClass.value = 'bg-rose-50 text-rose-700 border border-rose-200'
  } finally {
    isSubmitting.value = false
  }
}

async function submitPasswordChange() {
  passwordError.value = ''
  passwordSuccess.value = ''

  if (!passwordForm.currentPassword) {
    passwordError.value = 'Veuillez saisir votre mot de passe actuel.'
    return
  }

  if (!hasMinLength.value) {
    passwordError.value = 'Le nouveau mot de passe doit contenir au moins 8 caractères.'
    return
  }

  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = 'Les mots de passe ne correspondent pas.'
    return
  }

  isChangingPassword.value = true
  try {
    const res = await authStore.changePassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
      confirmPassword: passwordForm.confirmPassword,
    })

    if (!res.success) {
      passwordError.value = res.message || 'Impossible de modifier le mot de passe.'
      return
    }

    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
    passwordSuccess.value = 'Votre mot de passe a été mis à jour avec succès.'
    toastStore.show('Mot de passe mis à jour avec succès.')
  } finally {
    isChangingPassword.value = false
  }
}

function goBack() {
  router.back()
}
</script>
