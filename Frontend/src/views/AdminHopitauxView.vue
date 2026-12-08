<script setup>
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { formaterAdresse } from '../utils/adresseHopital'
import ModalHopital from '../components/ModalHopital.vue'
import PhotoHopital from '../components/PhotoHopital.vue'
import BoutonIcone from '../components/BoutonIcone.vue'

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

const modal = ref(null)

const afficher = (valeur) => (valeur == null || valeur === '' ? '—' : valeur)
const afficherMontant = (valeur) => (valeur == null ? '—' : formatMontant.format(valeur))

onMounted(() => {
  store.reinitialiser()
  store.fetchHopitaux()
})
</script>

<template>
  <main class="mx-auto max-w-7xl px-4 py-8 text-slate-900">
    <RouterLink to="/admin" class="text-sm font-medium text-fchu-paisible underline hover:text-fchu-paisible-dark">
      Retour à l’administration
    </RouterLink>
    <div class="mt-4 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-bold text-fchu-paisible">Hôpitaux</h1>
        <p class="mt-2 text-sm text-slate-600">Consultez les hôpitaux, ajoutez-en un et affichez ses emplacements.</p>
      </div>
      <button
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded-xl bg-fchu-paisible px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-fchu-paisible-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible"
        @click="modal = { hopital: null }"
      >
        <i class="fa-solid fa-plus text-fchu-espoir" aria-hidden="true"></i>
        Ajouter un hôpital
      </button>
    </div>

    <div class="mt-6 grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
      <div class="space-y-6">
        <section aria-labelledby="titre-liste-hopitaux" class="rounded-xl border border-slate-200 bg-white p-5">
          <h2 id="titre-liste-hopitaux" class="text-lg font-semibold text-fchu-paisible">Liste des hôpitaux</h2>

          <p v-if="chargement" role="status" class="mt-3 text-sm text-slate-600">Chargement des hôpitaux…</p>
          <div v-else-if="erreur" role="alert" class="mt-3 text-sm text-red-700">
            <p>{{ erreur }}</p>
            <button type="button" class="mt-2 underline" @click="store.fetchHopitaux">Réessayer</button>
          </div>
          <p v-else-if="!hopitaux.length" class="mt-3 text-sm text-slate-600">
            Aucun hôpital enregistré. Ajoutez-en un avec le bouton « Ajouter un hôpital ».
          </p>
          <ul v-else class="mt-3 space-y-3">
            <li
              v-for="hopital in hopitaux"
              :key="hopital.id"
              class="relative rounded-xl border bg-white pb-1 motion-safe:transition-colors"
              :class="hopitalSelectionne?.id === hopital.id
                ? 'border-fchu-paisible ring-2 ring-fchu-paisible/20'
                : 'border-slate-200 hover:border-slate-300'"
            >
              <PhotoHopital :hopital="hopital" />
              <div class="absolute bottom-2 right-2 z-10">
                <BoutonIcone
                  icone="fa-pen-to-square"
                  libelle="Modifier l’hôpital"
                  :nom-accessible="`Modifier ${hopital.acronyme || hopital.nom}`"
                  @click="modal = { hopital }"
                />
              </div>
              <button
                type="button"
                class="block w-full cursor-pointer py-2 pr-14 pl-3 text-left after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-fchu-paisible focus-visible:after:ring-inset"
                :aria-pressed="hopitalSelectionne?.id === hopital.id"
                @click="store.selectionnerHopital(hopital)"
              >
                <span class="block font-semibold leading-snug">{{ afficher(hopital.nom) }}</span>
                <span v-if="formaterAdresse(hopital)" class="mt-0.5 block text-xs text-slate-500">
                  {{ formaterAdresse(hopital) }}
                </span>
              </button>
            </li>
          </ul>
        </section>

      </div>

      <section
        aria-labelledby="titre-emplacements-hopital"
        :aria-busy="chargementEmplacements"
        class="rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 id="titre-emplacements-hopital" class="text-lg font-semibold text-fchu-paisible">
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
                    class="text-fchu-paisible underline hover:text-fchu-paisible-dark"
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

    <ModalHopital v-if="modal" :hopital="modal.hopital" @fermer="modal = null" />
  </main>
</template>
