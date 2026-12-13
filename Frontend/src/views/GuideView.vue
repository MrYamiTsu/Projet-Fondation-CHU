<template>
  <main class="min-h-screen bg-white text-slate-800 pb-20">
    <div class="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
      <div class="border-b border-slate-200 pb-6">
        <nav aria-label="Fil d'Ariane" class="mb-4 flex items-center gap-2 text-xs text-slate-500 print:hidden">
          <RouterLink to="/" class="hover:text-fchu-paisible transition-colors">
            Accueil
          </RouterLink>
          <span aria-hidden="true">/</span>
          <span class="text-slate-700 font-medium">Guide d'utilisation</span>
        </nav>

        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 class="text-2xl font-semibold tracking-tight text-fchu-paisible sm:text-3xl">
              {{ activeTab === 'admin' ? "Guide d'utilisation — Administrateur" : "Guide d'utilisation" }}
            </h1>
            <p class="mt-1.5 max-w-2xl text-sm text-slate-600">
              {{
                activeTab === 'admin'
                  ? 'Gestion des emplacements, des plans d’étages, des hôpitaux, des réservations et des comptes.'
                  : 'Consulter les emplacements à nommer dans les hôpitaux du CHU de Québec et soumettre une demande de réservation.'
              }}
            </p>
          </div>

          <button
            type="button"
            class="inline-flex shrink-0 cursor-pointer items-center gap-2 self-start rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:self-auto print:hidden"
            @click="imprimerGuide"
          >
            <i class="fa-solid fa-print text-[11px]" aria-hidden="true"></i>
            Imprimer
          </button>
        </div>

        <div
          v-if="isAdmin"
          role="tablist"
          aria-label="Choisir le guide"
          class="-mb-6 mt-6 flex gap-6 print:hidden"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'user'"
            class="no-press cursor-pointer border-b-2 pb-3 text-sm font-medium transition-colors"
            :class="
              activeTab === 'user'
                ? 'border-fchu-paisible text-fchu-paisible'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            "
            @click="selectTab('user')"
          >
            Guide de l'utilisateur
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'admin'"
            class="no-press cursor-pointer border-b-2 pb-3 text-sm font-medium transition-colors"
            :class="
              activeTab === 'admin'
                ? 'border-fchu-paisible text-fchu-paisible'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            "
            @click="selectTab('admin')"
          >
            Guide de l'administrateur
          </button>
        </div>
      </div>

      <div class="mt-8 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-14">
        <aside class="w-full shrink-0 lg:sticky lg:top-24 lg:w-60 print:hidden">
          <div class="relative">
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Filtrer les sections..."
              aria-label="Rechercher dans le guide"
              class="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-3 pr-8 text-sm text-slate-800 placeholder:text-slate-400 focus:border-fchu-paisible focus:outline-none"
            />
            <button
              v-if="searchQuery"
              type="button"
              aria-label="Effacer la recherche"
              class="no-press absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              @click="searchQuery = ''"
            >
              <i class="fa-solid fa-xmark text-xs" aria-hidden="true"></i>
            </button>
          </div>

          <nav aria-label="Sommaire du guide" class="mt-6">
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Table des matières
            </p>
            <ul class="mt-3 border-l border-slate-200 space-y-1">
              <li v-for="section in filteredSections" :key="section.id">
                <button
                  type="button"
                  class="no-press -ml-px block w-full cursor-pointer border-l-2 py-1.5 pl-3.5 text-left text-sm transition-colors"
                  :class="
                    activeSectionId === section.id
                      ? 'border-fchu-paisible font-medium text-fchu-paisible'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  "
                  @click="scrollToSection(section.id)"
                >
                  {{ section.numero }}. {{ section.titre }}
                </button>
              </li>
            </ul>
          </nav>
        </aside>

        <div class="min-w-0 flex-1 max-w-3xl">
          <div
            v-if="filteredSections.length === 0"
            class="border-t border-slate-200 py-10 text-sm text-slate-600"
          >
            <p class="font-medium text-slate-900">
              Aucun résultat pour « {{ searchQuery }} ».
            </p>
            <p class="mt-1">
              Essayez un autre terme comme « réservation », « filtre », « plan » ou « mot de passe ».
            </p>
            <button
              type="button"
              class="mt-4 cursor-pointer text-sm font-medium text-fchu-paisible underline underline-offset-4 hover:text-fchu-paisible-light"
              @click="searchQuery = ''"
            >
              Réinitialiser le filtre
            </button>
          </div>

          <div v-else class="divide-y divide-slate-200">
            <article
              v-for="(section, index) in filteredSections"
              :id="section.id"
              :key="section.id"
              class="scroll-mt-24"
              :class="index === 0 ? 'pb-10' : 'py-10'"
            >
              <h2 class="text-xl font-semibold text-fchu-paisible">
                {{ section.numero }}. {{ section.titre }}
              </h2>

              <p v-if="section.intro" class="mt-3 text-sm leading-relaxed text-slate-700">
                {{ section.intro }}
              </p>

              <ol
                v-if="section.etapes?.length"
                class="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700 marker:font-medium marker:text-slate-500"
              >
                <li v-for="(etape, idx) in section.etapes" :key="idx">
                  {{ etape }}
                </li>
              </ol>

              <ul
                v-if="section.puces?.length"
                class="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 marker:text-slate-400"
              >
                <li v-for="(puce, idx) in section.puces" :key="idx">
                  {{ puce }}
                </li>
              </ul>

              <div v-if="section.sousSections?.length" class="mt-6 space-y-6">
                <div v-for="(sub, subIdx) in section.sousSections" :key="subIdx">
                  <h3 class="text-sm font-semibold text-slate-900">
                    {{ sub.titre }}
                  </h3>

                  <ol
                    v-if="sub.etapes?.length"
                    class="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 marker:font-medium marker:text-slate-500"
                  >
                    <li v-for="(etape, idx) in sub.etapes" :key="idx">
                      {{ etape }}
                    </li>
                  </ol>

                  <ul
                    v-if="sub.puces?.length"
                    class="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 marker:text-slate-400"
                  >
                    <li v-for="(puce, idx) in sub.puces" :key="idx">
                      {{ puce }}
                    </li>
                  </ul>
                </div>
              </div>

              <div v-if="section.tableau" class="mt-6">
                <h3 v-if="section.tableau.titre" class="mb-2.5 text-sm font-semibold text-slate-900">
                  {{ section.tableau.titre }}
                </h3>
                <div class="overflow-x-auto border border-slate-200 rounded-md">
                  <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead class="bg-slate-50">
                      <tr>
                        <th
                          v-for="(col, colIdx) in section.tableau.colonnes"
                          :key="colIdx"
                          scope="col"
                          class="px-4 py-2.5 text-xs font-semibold text-slate-700"
                        >
                          {{ col }}
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200 bg-white">
                      <tr v-for="(ligne, rowIdx) in section.tableau.lignes" :key="rowIdx">
                        <td
                          v-for="(cell, cellIdx) in ligne"
                          :key="cellIdx"
                          class="px-4 py-2.5 align-top leading-relaxed"
                          :class="cellIdx === 0 ? 'font-medium text-slate-900' : 'text-slate-600'"
                        >
                          {{ cell }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <p v-if="section.note" class="mt-4 text-sm leading-relaxed text-slate-600">
                {{ section.note }}
              </p>

              <div v-if="section.callouts?.length" class="mt-5 space-y-3">
                <div
                  v-for="(callout, cIdx) in section.callouts"
                  :key="cIdx"
                  class="border-l-2 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700"
                  :class="callout.type === 'warning' ? 'border-amber-600' : 'border-fchu-paisible'"
                >
                  <span class="font-semibold text-slate-900">{{ callout.titre }} — </span>
                  <span>{{ callout.texte }}</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'
import { USER_GUIDE_SECTIONS, ADMIN_GUIDE_SECTIONS } from '../data/guideContent.js'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { isAdmin } = storeToRefs(authStore)

const activeTab = ref(route.query.tab === 'admin' && isAdmin.value ? 'admin' : 'user')
const searchQuery = ref('')
const activeSectionId = ref(USER_GUIDE_SECTIONS[0].id)

const currentSections = computed(() =>
  activeTab.value === 'admin' && isAdmin.value ? ADMIN_GUIDE_SECTIONS : USER_GUIDE_SECTIONS,
)

function sectionMatchesQuery(section, normalized) {
  const parts = [
    section.titre,
    section.intro,
    section.note,
    ...(section.etapes || []),
    ...(section.puces || []),
    ...(section.sousSections || []).flatMap((s) => [s.titre, ...(s.etapes || []), ...(s.puces || [])]),
    ...(section.tableau ? [section.tableau.titre, ...section.tableau.colonnes, ...section.tableau.lignes.flat()] : []),
    ...(section.callouts || []).flatMap((c) => [c.titre, c.texte]),
  ]
  return parts
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(normalized)
}

const filteredSections = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return currentSections.value
  return currentSections.value.filter((section) => sectionMatchesQuery(section, q))
})

function selectTab(tab) {
  if (tab === 'admin' && !isAdmin.value) return
  activeTab.value = tab
  searchQuery.value = ''
  const nextSections = tab === 'admin' ? ADMIN_GUIDE_SECTIONS : USER_GUIDE_SECTIONS
  activeSectionId.value = nextSections[0]?.id || ''
  router.replace({ name: 'guide', query: tab === 'admin' ? { tab: 'admin' } : {} })
}

function scrollToSection(id) {
  activeSectionId.value = id
  const el = document.getElementById(id)
  if (el && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function imprimerGuide() {
  window.print()
}

watch(
  () => [route.query.tab, isAdmin.value],
  ([tab, admin]) => {
    if (tab === 'admin' && admin) {
      activeTab.value = 'admin'
      activeSectionId.value = ADMIN_GUIDE_SECTIONS[0].id
    } else {
      activeTab.value = 'user'
      activeSectionId.value = USER_GUIDE_SECTIONS[0].id
    }
  },
)
</script>
