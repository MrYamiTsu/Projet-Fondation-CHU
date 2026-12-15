<template>
  <main class="flex min-h-[70vh] items-center justify-center bg-white px-4 py-16 sm:px-6 lg:px-8">
    <div class="w-full max-w-lg text-center sm:text-left">
      <p class="text-sm font-semibold tracking-wider text-fchu-paisible-light">
        Erreur 404
      </p>
      <h1 class="mt-2 text-3xl font-semibold tracking-tight text-fchu-paisible sm:text-4xl">
        Page introuvable
      </h1>
      <p class="mt-4 text-sm leading-relaxed text-slate-600">
        La page que vous recherchez n'existe pas, a été déplacée ou l'adresse saisie est incorrecte.
      </p>
      <p v-if="cheminDemande" class="mt-2 break-all text-xs text-slate-400">
        Adresse demandée : <code class="font-mono text-slate-500">{{ cheminDemande }}</code>
      </p>

      <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <RouterLink
          to="/"
          class="inline-flex items-center justify-center rounded-md bg-fchu-paisible px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-fchu-paisible-light"
        >
          Retour à l'accueil
        </RouterLink>
        <button
          type="button"
          class="inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
          @click="revenirEnArriere"
        >
          Page précédente
        </button>
      </div>

      <div class="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-500">
        Besoin d'aide pour naviguer sur la plateforme ?
        <RouterLink
          to="/guide"
          class="ml-1 font-medium text-fchu-paisible underline underline-offset-4 hover:text-fchu-paisible-light"
        >
          Consulter le guide d'utilisation
        </RouterLink>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const cheminDemande = computed(() => route.fullPath || '')

function revenirEnArriere() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/')
  }
}
</script>
