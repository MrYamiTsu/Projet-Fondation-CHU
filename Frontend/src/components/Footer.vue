<template>
  <footer class="border-t border-white/10 bg-fchu-paisible text-white/80 print:hidden">
    <div class="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div class="grid grid-cols-1 gap-8 md:grid-cols-12">
        <div class="md:col-span-5">
          <RouterLink to="/" class="inline-flex items-center gap-3.5">
            <img
              :src="logoEspoir"
              alt="Fondation du CHU de Québec"
              class="fchu-logo h-9 w-auto"
            />
            <span class="border-l border-white/15 pl-3.5">
              <span class="block text-sm font-semibold text-white">Fondation du CHU de Québec</span>
              <span class="block text-xs text-white/65">Espaces et commandites</span>
            </span>
          </RouterLink>
          <p class="mt-4 max-w-sm text-xs leading-relaxed text-white/65">
            Plateforme de consultation et de réservation des espaces hospitaliers à nommer au sein du réseau du CHU de Québec — Université Laval.
          </p>
        </div>

        <div class="md:col-span-3">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-white/50">
            Navigation
          </h2>
          <ul class="mt-3 space-y-2 text-sm">
            <li>
              <RouterLink to="/" class="text-white/80 transition-colors hover:text-white">
                Accueil
              </RouterLink>
            </li>
            <li>
              <RouterLink to="/#emplacements" class="text-white/80 transition-colors hover:text-white">
                Emplacements
              </RouterLink>
            </li>
            <li>
              <RouterLink to="/guide" class="text-white/80 transition-colors hover:text-white">
                Guide d'utilisation
              </RouterLink>
            </li>
            <li v-if="isAuthenticated">
              <RouterLink to="/mes-reservations" class="text-white/80 transition-colors hover:text-white">
                Mes réservations
              </RouterLink>
            </li>
            <li v-if="isAuthenticated">
              <RouterLink to="/profil" class="text-white/80 transition-colors hover:text-white">
                Mon profil
              </RouterLink>
            </li>
          </ul>
        </div>

        <div class="md:col-span-4">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-white/50">
            {{ isAdmin ? 'Administration & Aide' : 'Aide & Fondation' }}
          </h2>
          <ul class="mt-3 space-y-2 text-sm">
            <li v-if="isAdmin">
              <RouterLink to="/admin" class="text-white/80 transition-colors hover:text-white">
                Tableau de bord
              </RouterLink>
            </li>
            <li v-if="isAdmin">
              <RouterLink
                :to="{ name: 'guide', query: { tab: 'admin' } }"
                class="text-white/80 transition-colors hover:text-white"
              >
                Guide administrateur
              </RouterLink>
            </li>
            <li>
              <a
                href="https://fondationduchudequebec.org"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 text-white/80 transition-colors hover:text-white"
              >
                Site officiel de la Fondation
                <i class="fa-solid fa-arrow-up-right-from-square text-[10px] text-white/50" aria-hidden="true"></i>
              </a>
            </li>
          </ul>
          <p class="mt-4 text-xs leading-relaxed text-white/55">
            Pour modifier une réservation confirmée ou obtenir de l'assistance, communiquez avec l'équipe de la Fondation.
          </p>
        </div>
      </div>

      <div class="mt-8 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
        <p>&copy; {{ currentYear }} Fondation du CHU de Québec. Tous droits réservés.</p>
        <p>CHUL · HEJ · HSFA · HSS · HDQ</p>
      </div>
    </div>
  </footer>
</template>

<script setup>
import { storeToRefs } from 'pinia'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'
import logoEspoir from '../assets/brand/FCHUQC_logo-Espoir-144.png'

const authStore = useAuthStore()
const { isAuthenticated, isAdmin } = storeToRefs(authStore)
const currentYear = new Date().getFullYear()
</script>
