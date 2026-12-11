<script setup>
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { formaterAdresse } from '../utils/adresseHopital'
import ModalHopital from '../components/ModalHopital.vue'
import PhotoHopital from '../components/PhotoHopital.vue'
import BoutonIcone from '../components/BoutonIcone.vue'
import ConfirmDeleteModal from '../components/ConfirmDeleteModal.vue'
import { useToastStore } from '../stores/toast'
import AfficherPlus from '../components/AfficherPlus.vue'
import { useAffichageProgressif } from '../composables/useAffichageProgressif'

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

const { visibles, resteAfficher, afficherPlus } = useAffichageProgressif(emplacements)
const modal = ref(null)
const aBasculer = ref(null)
const toast = useToastStore()

const BASCULES = {
  desactiver: {
    titre: 'Désactiver cet hôpital ?',
    mot: 'DESACTIVER',
    bouton: 'Désactiver',
    succes: 'Hôpital désactivé',
    consequences: [
      'L’hôpital disparaît de la carte et de la liste publique.',
      'Aucune nouvelle réservation n’est possible sur ses emplacements.',
      'Les réservations existantes sont conservées.',
    ],
  },
  reactiver: {
    titre: 'Réactiver cet hôpital ?',
    mot: 'REACTIVER',
    bouton: 'Réactiver',
    succes: 'Hôpital réactivé',
    consequences: [
      'L’hôpital réapparaît sur la carte et dans la liste publique.',
      'Ses emplacements peuvent de nouveau être réservés.',
    ],
  },
}
const bascule = computed(() => BASCULES[aBasculer.value?.actif === false ? 'reactiver' : 'desactiver'])

function basculer() {
  return store.changerActif(aBasculer.value.id, aBasculer.value.actif === false)
}

function apresBascule() {
  toast.show(`${bascule.value.succes} — ${aBasculer.value.nom}`)
}

const afficher = (valeur) => (valeur == null || valeur === '' ? '—' : valeur)
const afficherMontant = (valeur) => (valeur == null ? '—' : formatMontant.format(valeur))

onMounted(() => {
  store.reinitialiser()
  store.fetchHopitaux(true)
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
      <div class="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-fchu-paisible">Hôpitaux</h1>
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

      <div class="mt-6 space-y-6">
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
            <button type="button" class="mt-2 underline cursor-pointer" @click="store.fetchHopitaux(true)">Réessayer</button>
          </div>
          <p v-else-if="!hopitaux.length" class="mt-3 text-sm text-slate-600">
            Aucun hôpital enregistré. Ajoutez-en un avec le bouton « Ajouter un hôpital ».
          </p>
          <ul v-else class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            <li
              v-for="hopital in hopitaux"
              :key="hopital.id"
              class="relative rounded-xl border bg-white pb-1.5 motion-safe:transition-colors"
              :class="hopitalSelectionne?.id === hopital.id
                ? 'border-fchu-paisible ring-2 ring-fchu-paisible/20'
                : 'border-slate-200 hover:border-slate-300'"
            >
              <PhotoHopital :hopital="hopital" />
              <span
                v-if="hopital.actif === false"
                class="absolute right-2 top-2 rounded-md bg-red-700 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs"
              >
                Inactif
              </span>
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
                class="block w-full cursor-pointer pt-2.5 pb-1.5 pr-14 pl-3.5 text-left after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-fchu-paisible focus-visible:after:ring-inset"
                :aria-pressed="hopitalSelectionne?.id === hopital.id"
                @click="store.selectionnerHopital(hopital)"
              >
                <span class="block text-sm font-semibold leading-snug text-slate-900">{{ afficher(hopital.nom) }}</span>
                <span v-if="formaterAdresse(hopital)" class="mt-0.5 block text-xs text-slate-500 line-clamp-1">
                  {{ formaterAdresse(hopital) }}
                </span>
              </button>
              <div class="relative z-10 px-3 pb-1.5">
                <button
                  type="button"
                  class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible"
                  :class="hopital.actif === false
                    ? 'border-fchu-paisible bg-white text-fchu-paisible hover:bg-slate-50'
                    : 'border-red-200 bg-white text-red-700 hover:bg-red-50'"
                  @click="aBasculer = hopital"
                >
                  <i :class="['fa-solid', hopital.actif === false ? 'fa-rotate-left' : 'fa-ban']" aria-hidden="true"></i>
                  {{ hopital.actif === false ? 'Réactiver' : 'Désactiver' }}<span class="sr-only"> — {{ hopital.acronyme || hopital.nom }}</span>
                </button>
              </div>
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="titre-emplacements-hopital"
          :aria-busy="chargementEmplacements"
          class="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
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
                <tr v-for="emplacement in visibles" :key="emplacement.id" class="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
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
            <AfficherPlus v-if="resteAfficher" @afficher="afficherPlus" />
          </div>
        </section>
      </div>

      <ModalHopital v-if="modal" :hopital="modal.hopital" @fermer="modal = null" />
      <ConfirmDeleteModal
        :is-open="aBasculer !== null"
        :title="bascule.titre"
        :item-name="aBasculer?.nom ?? ''"
        :consequences="bascule.consequences"
        :confirm-word="bascule.mot"
        :confirm-label="bascule.bouton"
        reversible
        :on-confirm="basculer"
        @deleted="apresBascule"
        @close="aBasculer = null"
      />
    </main>
  </div>
</template>
