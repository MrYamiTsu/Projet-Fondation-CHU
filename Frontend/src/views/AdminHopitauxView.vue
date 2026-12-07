<script setup>
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { formaterAdresse } from '../utils/adresseHopital'
import FormulaireHopital from '../components/FormulaireHopital.vue'
import PhotoHopital from '../components/PhotoHopital.vue'

const store = useHopitauxStore()
const {
  hopitaux,
  chargement,
  erreur,
  hopitalSelectionne,
  emplacements,
  chargementEmplacements,
  erreurEmplacements,
} = storeToRefs(store)

const afficher = (valeur) => (valeur == null || valeur === '' ? '—' : valeur)
const afficherMontant = (valeur) => (valeur == null ? '—' : formatMontant.format(valeur))

onMounted(() => {
  store.reinitialiser()
  store.fetchHopitaux()
})
</script>

<template>
  <div class="min-h-[calc(100vh-4rem)] bg-slate-50">
    <main class="mx-auto max-w-[1440px] px-4 py-8 pb-14 sm:px-6 lg:px-8 text-slate-900">
      <RouterLink
        to="/admin"
        class="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-fchu-paisible transition-colors group"
      >
        <i class="fa-solid fa-arrow-left group-hover:-translate-x-1 transition-transform" aria-hidden="true"></i>
        <span>Retour à l’administration</span>
      </RouterLink>
    <h1 class="mt-4 text-2xl sm:text-3xl font-bold text-fchu-paisible">Hôpitaux</h1>
    <p class="mt-2 text-sm text-slate-600">Consultez les hôpitaux, ajoutez-en un et affichez ses emplacements.</p>

      <div class="mt-6 space-y-6">
        <!-- 1. Grille horizontale des hôpitaux -->
        <section aria-labelledby="titre-liste-hopitaux" class="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titre-liste-hopitaux" class="text-base sm:text-lg font-semibold text-fchu-paisible">
              Liste des hôpitaux
            </h2>
            <span v-if="hopitaux.length" class="text-xs font-medium text-slate-500">
              {{ hopitaux.length }} établissement{{ hopitaux.length > 1 ? 's' : '' }}
            </span>
          </div>

          <p v-if="chargement" role="status" class="mt-3 text-sm text-slate-600">Chargement des hôpitaux…</p>
          <div v-else-if="erreur" role="alert" class="mt-3 text-sm text-red-700">
            <p>{{ erreur }}</p>
            <button type="button" class="mt-2 underline cursor-pointer" @click="store.fetchHopitaux">Réessayer</button>
          </div>
          <p v-else-if="!hopitaux.length" class="mt-3 text-sm text-slate-600">
            Aucun hôpital enregistré. Ajoutez-en un avec le formulaire ci-dessous.
          </p>
          <ul v-else class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            <li
              v-for="hopital in hopitaux"
              :key="hopital.id"
              class="relative overflow-hidden rounded-xl border bg-white pb-1.5 motion-safe:transition-colors"
              :class="hopitalSelectionne?.id === hopital.id
                ? 'border-fchu-paisible ring-2 ring-fchu-paisible/20'
                : 'border-slate-200 hover:border-slate-300'"
            >
              <PhotoHopital :hopital="hopital" />
              <button
                type="button"
                class="block w-full cursor-pointer px-3.5 pt-2.5 pb-1.5 text-left after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-fchu-paisible focus-visible:after:ring-inset"
                :aria-pressed="hopitalSelectionne?.id === hopital.id"
                @click="store.selectionnerHopital(hopital)"
              >
                <span class="block text-sm font-semibold leading-snug text-slate-900">{{ afficher(hopital.nom) }}</span>
                <span v-if="formaterAdresse(hopital)" class="mt-0.5 block text-xs text-slate-500 line-clamp-1">
                  {{ formaterAdresse(hopital) }}
                </span>
              </button>
            </li>
          </ul>
        </section>

        <!-- 2. Emplacements à gauche + Formulaire d'ajout équilibré à droite -->
        <div class="grid items-start gap-6 lg:grid-cols-12">
          <section
            aria-labelledby="titre-emplacements-hopital"
            :aria-busy="chargementEmplacements"
            class="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
          >
            <h2 id="titre-emplacements-hopital" class="text-base sm:text-lg font-semibold text-fchu-paisible">
              {{ hopitalSelectionne ? `Emplacements — ${afficher(hopitalSelectionne.nom)}` : 'Emplacements' }}
            </h2>

            <p v-if="!hopitalSelectionne" class="mt-3 text-sm text-slate-600">
              Choisissez un hôpital dans la liste ci-dessus pour voir ses emplacements.
            </p>
            <p v-else-if="chargementEmplacements" role="status" class="mt-3 text-sm text-slate-600">
              Chargement des emplacements…
            </p>
            <div v-else-if="erreurEmplacements" role="alert" class="mt-3 text-sm text-red-700">
              <p>{{ erreurEmplacements }}</p>
              <button type="button" class="mt-2 underline cursor-pointer" @click="store.selectionnerHopital(hopitalSelectionne)">
                Réessayer
              </button>
            </div>
            <p v-else-if="!emplacements.length" class="mt-3 text-sm text-slate-600">
              Aucun emplacement pour cet hôpital.
            </p>
            <div v-else class="mt-4 overflow-x-auto">
              <table class="w-full text-left text-sm">
                <caption class="sr-only">Emplacements de l’hôpital sélectionné</caption>
                <thead class="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <tr>
                    <th scope="col" class="py-2.5 pr-4">Lieu spécifique</th>
                    <th scope="col" class="py-2.5 pr-4">Local ou pavillon</th>
                    <th scope="col" class="py-2.5 pr-4">Catégorie</th>
                    <th scope="col" class="py-2.5 pr-4">Statut</th>
                    <th scope="col" class="py-2.5 text-right">Valeur toponymique</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="emplacement in emplacements" :key="emplacement.id" class="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                    <th scope="row" class="py-3 pr-4 font-medium">
                      <RouterLink
                        :to="{ name: 'emplacement-detail', params: { id: emplacement.id } }"
                        class="text-fchu-paisible underline hover:text-fchu-paisible-dark"
                      >
                        {{ afficher(emplacement.lieu_specifique) }}
                      </RouterLink>
                    </th>
                    <td class="py-3 pr-4 text-slate-600">{{ afficher(emplacement.no_local_pavillon) }}</td>
                    <td class="py-3 pr-4 text-slate-600">{{ afficher(emplacement.categorie) }}</td>
                    <td class="py-3 pr-4 text-slate-600">{{ afficher(emplacement.statut) }}</td>
                    <td class="py-3 text-right font-medium text-slate-900">{{ afficherMontant(emplacement.valeur_toponymique) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <div class="lg:col-span-5">
            <FormulaireHopital />
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
