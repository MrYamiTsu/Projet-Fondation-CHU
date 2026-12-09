<template>
    <main class="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-8 pb-14 sm:px-6 lg:px-8">
        <!-- Message d'alerte si non connecté -->
        <div v-if="!authStore.isAuthenticated"
            class="max-w-xl mx-auto bg-fchu-paisible text-white p-5 sm:p-6 rounded-xl flex items-center gap-4">
            <div class="p-3 bg-white/10 text-fchu-espoir rounded-lg shrink-0">
                <i class="fa-solid fa-lock text-lg"></i>
            </div>
            <div>
                <h3 class="font-semibold text-base sm:text-lg">Authentification requise</h3>
                <p class="text-sm text-white/75 mt-0.5">Veuillez vous connecter pour accéder à votre profil.</p>
            </div>
        </div>

        <!-- Formulaire affiché uniquement si connecté -->
        <div v-if="authStore.isAuthenticated"
            class="max-w-xl mx-auto bg-white p-5 sm:p-8 rounded-xl border border-slate-200">
            <h2 class="text-xl sm:text-2xl font-bold text-fchu-paisible mb-6">Modifier le profil utilisateur</h2>

            <div v-if="feedbackMessage" :class="feedbackClass" class="p-4 rounded-lg mb-6 text-sm font-medium">
                {{ feedbackMessage }}
            </div>

            <form @submit.prevent="updateUser" class="space-y-5">
                <div>
                    <label class="block text-sm font-medium text-slate-700 mb-1">Nom</label>
                    <input v-model="form.name" type="text" required
                        class="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-fchu-paisible/20 focus:border-fchu-paisible outline-none transition-all text-slate-800"
                        placeholder="Entrez le nom" />
                </div>

                <div>
                    <label class="block text-sm font-medium text-slate-700 mb-1">Adresse e-mail</label>
                    <input v-model="form.email" type="email" required
                        class="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-fchu-paisible/20 focus:border-fchu-paisible outline-none transition-all text-slate-800"
                        placeholder="exemple@courriel.com" />
                </div>

                <div v-if="authStore.isAdmin" class="flex items-center gap-3 pt-2">
                    <input id="isAdmin" v-model="form.isAdmin" type="checkbox"
                        :disabled="isOwnProfile"
                        class="w-5 h-5 text-fchu-paisible border-slate-300 rounded focus:ring-fchu-paisible disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer" />
                    <label for="isAdmin" class="text-sm font-medium text-slate-700" :class="isOwnProfile ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'">
                        Accès administrateur
                        <span v-if="isOwnProfile" class="block text-xs font-normal text-slate-500">
                            Vous ne pouvez pas retirer vos propres droits administrateur.
                        </span>
                    </label>
                </div>

                <div class="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-4 border-t border-slate-100">
                    <button type="button" @click="goBack"
                        class="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors cursor-pointer">
                        Annuler
                    </button>
                    <button type="submit" :disabled="isSubmitting"
                        class="px-5 py-2.5 rounded-lg bg-fchu-paisible hover:bg-fchu-paisible-dark text-white font-medium transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
                        <i v-if="isSubmitting" class="fa-solid fa-spinner animate-spin"></i>
                        Enregistrer les modifications
                    </button>
                </div>
            </form>
        </div>
    </main>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const isOwnProfile = computed(() => {
    if (!route.params.id) return true
    return Number(route.params.id) === Number(authStore.currentUser?.id)
})

const isSubmitting = ref(false)
const feedbackMessage = ref('')
const feedbackClass = ref('')

const form = reactive({
    name: '',
    email: '',
    isAdmin: false
})

onMounted(() => {
    if (!authStore.isAuthenticated) {
        return
    }

    const userId = route.params.id
    let targetUser = null

    if (userId) {
        targetUser = authStore.users?.find(u => u.id == userId)
    } else {
        targetUser = authStore.currentUser
    }

    if (targetUser) {
        form.name = targetUser.name || targetUser.nom || targetUser.username || ''
        form.email = targetUser.email || ''
        form.isAdmin = Boolean(targetUser.isAdmin || targetUser.admin)
    }
})

async function updateUser() {
    isSubmitting.value = true
    feedbackMessage.value = ''

    try {
        await new Promise(resolve => setTimeout(resolve, 800))

        feedbackMessage.value = 'Profil mis à jour avec succès !'
        feedbackClass.value = 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    } catch (error) {
        feedbackMessage.value = 'Erreur lors de la mise à jour de l’utilisateur.'
        feedbackClass.value = 'bg-rose-50 text-rose-700 border border-rose-200'
    } finally {
        isSubmitting.value = false
    }
}

function goBack() {
    router.back()
}
</script>