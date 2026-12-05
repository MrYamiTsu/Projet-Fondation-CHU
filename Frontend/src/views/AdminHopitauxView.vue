<script setup>
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { formaterAdresse } from '../utils/adresseHopital'
import FormulaireHopital from '../components/FormulaireHopital.vue'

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
  <main class="mx-auto max-w-7xl px-4 py-8 text-slate-900">
    <RouterLink to="/admin" class="text-sm text-teal-800 underline">Retour à l’administration</RouterLink>
    <h1 class="mt-4 text-3xl font-bold">Hôpitaux</h1>
    <p class="mt-2 text-sm text-slate-600">Consultez les hôpitaux, ajoutez-en un et affichez ses emplacements.</p>

    <div class="mt-6 grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
      <div class="space-y-6">
        <section aria-labelledby="titre-liste-hopitaux" class="rounded-xl border border-slate-200 bg-white p-5">
          <h2 id="titre-liste-hopitaux" class="text-lg font-semibold">Liste des hôpitaux</h2>

          <p v-if="chargement" role="status" class="mt-3 text-sm text-slate-600">Chargement des hôpitaux…</p>
          <div v-else-if="erreur" role="alert" class="mt-3 text-sm text-red-700">
            <p>{{ erreur }}</p>
            <button type="button" class="mt-2 underline" @click="store.fetchHopitaux">Réessayer</button>
          </div>
          <p v-else-if="!hopitaux.length" class="mt-3 text-sm text-slate-600">
            Aucun hôpital enregistré. Ajoutez-en un avec le formulaire ci-dessous.
          </p>
          <ul v-else class="mt-3 space-y-2">
            <li v-for="hopital in hopitaux" :key="hopital.id">
              <button
                type="button"
                class="w-full rounded-lg border px-3 py-2 text-left transition-colors hover:bg-teal-50"
                :class="hopitalSelectionne?.id === hopital.id ? 'border-teal-600 bg-teal-50' : 'border-slate-200'"
                :aria-pressed="hopitalSelectionne?.id === hopital.id"
                @click="store.selectionnerHopital(hopital)"
              >
                <span class="block font-semibold">{{ afficher(hopital.acronyme) }}</span>
                <span class="block text-sm text-slate-600">{{ afficher(hopital.nom) }}</span>
                <span v-if="formaterAdresse(hopital)" class="block text-xs text-slate-500">
                  {{ formaterAdresse(hopital) }}
                </span>
              </button>
            </li>
          </ul>
        </section>

        <FormulaireHopital />
      </div>

      <section
        aria-labelledby="titre-emplacements-hopital"
        :aria-busy="chargementEmplacements"
        class="rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 id="titre-emplacements-hopital" class="text-lg font-semibold">
          {{ hopitalSelectionne ? `Emplacements — ${afficher(hopitalSelectionne.nom)}` : 'Emplacements' }}
        </h2>

        <p v-if="!hopitalSelectionne" class="mt-3 text-sm text-slate-600">
          Choisissez un hôpital dans la liste pour voir ses emplacements.
        </p>
        <p v-else-if="chargementEmplacements" role="status" class="mt-3 text-sm text-slate-600">
          Chargement des emplacements…
        </p>
        <div v-else-if="erreurEmplacements" role="alert" class="mt-3 text-sm text-red-700">
          <p>{{ erreurEmplacements }}</p>
          <button type="button" class="mt-2 underline" @click="store.selectionnerHopital(hopitalSelectionne)">
            Réessayer
          </button>
        </div>
        <p v-else-if="!emplacements.length" class="mt-3 text-sm text-slate-600">
          Aucun emplacement pour cet hôpital.
        </p>
        <div v-else class="mt-3 overflow-x-auto">
          <table class="w-full text-left text-sm">
            <caption class="sr-only">Emplacements de l’hôpital sélectionné</caption>
            <thead class="border-b border-slate-200 text-slate-600">
              <tr>
                <th scope="col" class="py-2 pr-4">Lieu spécifique</th>
                <th scope="col" class="py-2 pr-4">Local ou pavillon</th>
                <th scope="col" class="py-2 pr-4">Catégorie</th>
                <th scope="col" class="py-2 pr-4">Statut</th>
                <th scope="col" class="py-2 text-right">Valeur toponymique</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="emplacement in emplacements" :key="emplacement.id" class="border-b border-slate-100">
                <th scope="row" class="py-2 pr-4 font-medium">
                  <RouterLink
                    :to="{ name: 'emplacement-detail', params: { id: emplacement.id } }"
                    class="text-teal-800 underline"
                  >
                    {{ afficher(emplacement.lieu_specifique) }}
                  </RouterLink>
                </th>
                <td class="py-2 pr-4">{{ afficher(emplacement.no_local_pavillon) }}</td>
                <td class="py-2 pr-4">{{ afficher(emplacement.categorie) }}</td>
                <td class="py-2 pr-4">{{ afficher(emplacement.statut) }}</td>
                <td class="py-2 text-right">{{ afficherMontant(emplacement.valeur_toponymique) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
</template>
