<template>
  <header class="sticky top-0 z-40 border-b border-white/10 bg-fchu-paisible print:hidden">
    <div class="h-[3px] w-full bg-fchu-espoir"></div>

    <div
      class="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8"
    >
      <RouterLink to="/" class="flex shrink-0 items-center gap-3">
        <div class="py-1 pr-0.5 shrink-0">
          <img :src="logoEspoir" alt="Fondation du CHU de Québec" class="fchu-logo h-10 w-auto" />
        </div>
        <span
          class="hidden lg:inline border-l border-white/20 pl-3 text-sm font-medium text-white/85 whitespace-nowrap"
        >
          Espaces et commandites
        </span>
      </RouterLink>

      <nav
        aria-label="Navigation principale"
        class="hidden md:flex items-center gap-2 text-sm font-medium text-white/85"
      >
        <RouterLink
          to="/"
          class="whitespace-nowrap rounded-md px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
        >
          Accueil
        </RouterLink>

        <RouterLink
          to="/#emplacements"
          class="whitespace-nowrap rounded-md px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
        >
          Emplacements
        </RouterLink>
      </nav>

      <div class="flex shrink-0 items-center gap-2.5">
        <template v-if="isAuthenticated && currentUser">
          <div v-if="isAdmin" ref="adminMenuRef" class="relative hidden md:block">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-fchu-espoir/40 bg-white/5 px-3 py-1.5 text-xs font-semibold text-fchu-espoir transition-colors hover:bg-white/10"
              :class="{ 'bg-white/15 ring-1 ring-fchu-espoir/50': adminOpen || surPageAdmin }"
              aria-haspopup="menu"
              :aria-expanded="adminOpen"
              @click="toggleAdminMenu"
            >
              Administration
              <i
                class="fa-solid fa-chevron-down text-[10px] transition-transform"
                :class="{ 'rotate-180': adminOpen }"
                aria-hidden="true"
              ></i>
            </button>

            <Transition
              enter-active-class="transition duration-150 ease-out"
              enter-from-class="opacity-0 -translate-y-1 scale-[0.97]"
              enter-to-class="opacity-100 translate-y-0 scale-100"
              leave-active-class="transition duration-100 ease-in"
              leave-from-class="opacity-100 translate-y-0 scale-100"
              leave-to-class="opacity-0 -translate-y-1 scale-[0.97]"
            >
              <div
                v-if="adminOpen"
                role="menu"
                class="absolute right-0 z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
              >
                <p
                  class="px-4 pb-1 pt-2 text-[11px] font-semibold text-slate-400"
                  role="presentation"
                >
                  Emplacements
                </p>
                <RouterLink
                  to="/admin"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Tableau de bord
                </RouterLink>
                <RouterLink
                  :to="{ name: 'ajouter-emplacement' }"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Ajouter un emplacement
                </RouterLink>

                <div class="my-1 border-t border-slate-100" role="separator"></div>

                <p
                  class="px-4 pb-1 pt-2 text-[11px] font-semibold text-slate-400"
                  role="presentation"
                >
                  Hôpitaux
                </p>
                <RouterLink
                  :to="{ name: 'admin-hopitaux' }"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Gérer les hôpitaux
                </RouterLink>

                <div class="my-1 border-t border-slate-100" role="separator"></div>

                <p
                  class="px-4 pb-1 pt-2 text-[11px] font-semibold text-slate-400"
                  role="presentation"
                >
                  Réservations
                </p>
                <RouterLink
                  :to="{ name: 'admin-reservations', query: { statut: 'pending' } }"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Réservations en attente
                </RouterLink>
                <RouterLink
                  :to="{ name: 'admin-reservations' }"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Toutes les réservations
                </RouterLink>

                <div class="my-1 border-t border-slate-100" role="separator"></div>

                <RouterLink
                  :to="{ name: 'guide', query: { tab: 'admin' } }"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Guide administrateur
                </RouterLink>
              </div>
            </Transition>
          </div>

          <div ref="userMenuRef" class="relative hidden md:block">
            <button
              type="button"
              class="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium text-white/90 transition-colors hover:bg-white/10 hover:text-white"
              aria-haspopup="menu"
              :aria-expanded="userMenuOpen"
              @click="toggleUserMenu"
            >
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-fchu-espoir"
                aria-hidden="true"
              >
                {{ (userDisplayName || 'U').charAt(0).toUpperCase() }}
              </span>
              <span class="max-w-[140px] truncate text-xs font-medium">
                {{ userDisplayName }}
              </span>
              <i
                class="fa-solid fa-chevron-down text-[10px] text-white/70 transition-transform"
                :class="{ 'rotate-180': userMenuOpen }"
                aria-hidden="true"
              ></i>
            </button>

            <Transition
              enter-active-class="transition duration-150 ease-out"
              enter-from-class="opacity-0 -translate-y-1 scale-[0.97]"
              enter-to-class="opacity-100 translate-y-0 scale-100"
              leave-active-class="transition duration-100 ease-in"
              leave-from-class="opacity-100 translate-y-0 scale-100"
              leave-to-class="opacity-0 -translate-y-1 scale-[0.97]"
            >
              <div
                v-if="userMenuOpen"
                role="menu"
                class="absolute right-0 z-50 mt-2 w-52 origin-top-right overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
              >
                <div class="border-b border-slate-100 px-4 py-2">
                  <p class="truncate text-xs font-semibold text-slate-900">
                    {{ isAdmin ? 'Administrateur' : 'Membre' }}
                  </p>
                  <p v-if="currentUser.email" class="truncate text-[11px] text-slate-500">
                    {{ currentUser.email }}
                  </p>
                </div>

                <RouterLink
                  to="/mes-reservations"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Mes réservations
                </RouterLink>

                <RouterLink
                  to="/profil"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Mon profil
                </RouterLink>

                <RouterLink
                  to="/guide"
                  role="menuitem"
                  class="block px-4 py-2 text-sm text-slate-700 hover:bg-fchu-paisible-soft hover:text-fchu-paisible"
                >
                  Guide d'utilisation
                </RouterLink>

                <div class="my-1 border-t border-slate-100"></div>

                <button
                  type="button"
                  role="menuitem"
                  class="block w-full cursor-pointer px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  @click="deconnecter"
                >
                  Se déconnecter
                </button>
              </div>
            </Transition>
          </div>
        </template>

        <div v-else class="relative">
          <button
            type="button"
            class="cursor-pointer whitespace-nowrap rounded-md bg-fchu-espoir px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-fchu-paisible transition-colors hover:bg-fchu-espoir/90"
            @click.stop="authStore.openLogin()"
          >
            Connexion
          </button>
          <Auth :is-open="isLoginOpen" :users="authStore.users" @close="authStore.closeLogin()" />
        </div>

        <button
          type="button"
          class="inline-flex md:hidden items-center justify-center rounded-md p-2 text-white/85 hover:bg-white/10 hover:text-white cursor-pointer"
          :aria-expanded="mobileMenuOpen"
          aria-label="Ouvrir le menu"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <i
            :class="mobileMenuOpen ? 'fa-solid fa-xmark text-base' : 'fa-solid fa-bars text-base'"
            aria-hidden="true"
          ></i>
        </button>
      </div>
    </div>

    <Transition
      enter-active-class="transition duration-180 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-120 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div
        v-if="mobileMenuOpen"
        class="md:hidden border-t border-white/10 bg-fchu-paisible-dark px-4 py-3 space-y-1 text-sm"
      >
        <RouterLink
          to="/"
          class="block rounded-md px-3 py-2 font-medium text-white/90 hover:bg-white/10 hover:text-white"
        >
          Accueil
        </RouterLink>
        <RouterLink
          to="/#emplacements"
          class="block rounded-md px-3 py-2 font-medium text-white/90 hover:bg-white/10 hover:text-white"
        >
          Emplacements
        </RouterLink>
        <RouterLink
          to="/guide"
          class="block rounded-md px-3 py-2 font-medium text-white/90 hover:bg-white/10 hover:text-white"
        >
          Guide
        </RouterLink>

        <template v-if="isAuthenticated && currentUser">
          <div class="my-2 border-t border-white/10 pt-2 space-y-1">
            <RouterLink
              to="/mes-reservations"
              class="block rounded-md px-3 py-2 font-medium text-white/90 hover:bg-white/10 hover:text-white"
            >
              Mes réservations
            </RouterLink>
            <RouterLink
              to="/profil"
              class="block rounded-md px-3 py-2 font-medium text-white/90 hover:bg-white/10 hover:text-white"
            >
              Mon profil
            </RouterLink>
          </div>

          <div v-if="isAdmin" class="my-2 border-t border-white/10 pt-2 space-y-1">
            <p class="px-3 py-1 text-xs font-semibold text-fchu-espoir">Administration</p>
            <RouterLink
              to="/admin"
              class="block rounded-md px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
            >
              Tableau de bord
            </RouterLink>
            <RouterLink
              :to="{ name: 'ajouter-emplacement' }"
              class="block rounded-md px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
            >
              Ajouter un emplacement
            </RouterLink>
            <RouterLink
              :to="{ name: 'admin-hopitaux' }"
              class="block rounded-md px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
            >
              Gérer les hôpitaux
            </RouterLink>
            <RouterLink
              :to="{ name: 'admin-reservations', query: { statut: 'pending' } }"
              class="block rounded-md px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
            >
              Réservations en attente
            </RouterLink>
            <RouterLink
              :to="{ name: 'admin-reservations' }"
              class="block rounded-md px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
            >
              Toutes les réservations
            </RouterLink>
            <RouterLink
              :to="{ name: 'guide', query: { tab: 'admin' } }"
              class="block rounded-md px-3 py-2 text-white/90 hover:bg-white/10 hover:text-white"
            >
              Guide administrateur
            </RouterLink>
          </div>

          <div class="mt-2 flex items-center justify-between border-t border-white/10 pt-3 px-3">
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-white">
                {{ userDisplayName }}
              </p>
              <p v-if="currentUser.email" class="truncate text-[11px] text-white/75">
                {{ currentUser.email }}
              </p>
            </div>
            <button
              type="button"
              class="cursor-pointer rounded-md border border-white/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              @click="deconnecter"
            >
              Déconnexion
            </button>
          </div>
        </template>
      </div>
    </Transition>
  </header>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'
import { routeRequiresAuth } from '../session.js'
import Auth from './Auth.vue'
import logoEspoir from '../assets/brand/FCHUQC_logo-Espoir-144.png'

const authStore = useAuthStore()
const { currentUser, isAuthenticated, isAdmin, isLoginOpen } = storeToRefs(authStore)

const route = useRoute()
const router = useRouter()
const adminOpen = ref(false)
const userMenuOpen = ref(false)
const mobileMenuOpen = ref(false)
const adminMenuRef = ref(null)
const userMenuRef = ref(null)
const surPageAdmin = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'))

const userDisplayName = computed(() => {
  const user = currentUser.value
  if (!user) return ''
  const fullName = [user.prenom, user.nom].filter(Boolean).join(' ').trim()
  if (fullName) return fullName
  if (user.name && !user.name.includes('@')) return user.name
  return 'Mon compte'
})

function deconnecter() {
  const pageProtegee = routeRequiresAuth(route)
  authStore.logout()
  if (pageProtegee) router.push('/')
}

function toggleAdminMenu() {
  adminOpen.value = !adminOpen.value
  if (adminOpen.value) userMenuOpen.value = false
}

function toggleUserMenu() {
  userMenuOpen.value = !userMenuOpen.value
  if (userMenuOpen.value) adminOpen.value = false
}

function closeOnOutsideClick(event) {
  if (adminMenuRef.value && !adminMenuRef.value.contains(event.target)) {
    adminOpen.value = false
  }
  if (userMenuRef.value && !userMenuRef.value.contains(event.target)) {
    userMenuOpen.value = false
  }
}

function closeOnEscape(event) {
  if (event.key === 'Escape') {
    adminOpen.value = false
    userMenuOpen.value = false
    mobileMenuOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', closeOnOutsideClick)
  document.addEventListener('keydown', closeOnEscape)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeOnOutsideClick)
  document.removeEventListener('keydown', closeOnEscape)
})

watch(
  () => route.fullPath,
  () => {
    adminOpen.value = false
    userMenuOpen.value = false
    mobileMenuOpen.value = false
  },
)
</script>
