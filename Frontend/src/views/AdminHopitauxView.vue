<script setup>
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { formaterAdresse } from '../utils/adresseHopital'
import ModalHopital from '../components/ModalHopital.vue'
import PhotoHopital from '../components/PhotoHopital.vue'
import ConfirmDeleteModal from '../components/ConfirmDeleteModal.vue'
import { useToastStore } from '../stores/toast'
import AfficherPlus from '../components/AfficherPlus.vue'
import { useAffichageProgressif } from '../composables/useAffichageProgressif'
import GestionEtages from '../components/GestionEtages.vue'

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
const hopitauxActifs = computed(() => hopitaux.value.filter((h) => h.actif !== false))
const hopitauxInactifs = computed(() => hopitaux.value.filter((h) => h.actif === false))
const titreHopitauxInactifs = ref(null)
const modal = ref(null)
const aBasculer = ref(null)
const menuOuvert = ref(null)
const photos = {}

const ONGLETS = [
  { id: 'emplacements', libelle: 'Emplacements' },
  { id: 'etages', libelle: 'Plans d’étages' },
]
const ongletActif = ref('emplacements')

function changerOnglet(decalage) {
  const index = ONGLETS.findIndex((onglet) => onglet.id === ongletActif.value)
  ongletActif.value = ONGLETS[(index + decalage + ONGLETS.length) % ONGLETS.length].id
  document.getElementById(`onglet-${ongletActif.value}`)?.focus()
}

function basculerMenu(id) {
  menuOuvert.value = menuOuvert.value === id ? null : id
}

function fermerMenu() {
  if (menuOuvert.value === null) return
  document.getElementById(`photo-hopital-${menuOuvert.value}`)?.focus()
  menuOuvert.value = null
}

function choisir(action) {
  menuOuvert.value = null
  action()
}
const toast = useToastStore()

const BASCULES = {
  desactiver: {
    titre: 'Désactiver cet hôpital ?',
    mot: 'DESACTIVER',
    bouton: 'Désactiver',
    succes: 'Hôpital désactivé',
    consequences: [
      'L’hôpital disparaît de la carte et de la liste publique.',
      'Tous ses emplacements sont aussi désactivés : plus aucune nouvelle réservation.',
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
      'Tous ses emplacements sont aussi réactivés, même ceux désactivés un par un.',
    ],
  },
}
const bascule = computed(() => BASCULES[aBasculer.value?.actif === false ? 'reactiver' : 'desactiver'])

function basculer() {
  return store.changerActif(aBasculer.value.id, aBasculer.value.actif === false)
}

function apresBascule() {
  toast.show(`${bascule.value.succes} — ${aBasculer.value.nom}`)
  titreHopitauxInactifs.value?.focus()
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
            <span v-if="hopitauxActifs.length" class="text-xs font-medium text-slate-500">
              {{ hopitauxActifs.length }} établissement{{ hopitauxActifs.length > 1 ? 's' : '' }}
            </span>
          </div>

          <p v-if="chargement" role="status" class="mt-3 text-sm text-slate-600">Chargement des hôpitaux…</p>
          <div v-else-if="erreur" role="alert" class="mt-3 text-sm text-red-700">
            <p>{{ erreur }}</p>
            <button type="button" class="mt-2 underline cursor-pointer" @click="store.fetchHopitaux(true)">Réessayer</button>
          </div>
          <p v-else-if="!hopitauxActifs.length" class="mt-3 text-sm text-slate-600">
            Aucun hôpital actif. Ajoutez-en un avec le bouton « Ajouter un hôpital ».
          </p>
          <ul v-else class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            <li
              v-for="hopital in hopitauxActifs"
              :key="hopital.id"
              class="relative rounded-xl border bg-white pb-1.5 motion-safe:transition-colors"
              :class="hopitalSelectionne?.id === hopital.id
                ? 'border-fchu-paisible ring-2 ring-fchu-paisible/20'
                : 'border-slate-200 hover:border-slate-300'"
            >
              <PhotoHopital :ref="(el) => (photos[hopital.id] = el)" :hopital="hopital" />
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
              <div class="absolute bottom-2 right-2 z-30" @keydown.esc.stop="fermerMenu">
                <button
                  :id="`photo-hopital-${hopital.id}`"
                  type="button"
                  class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-fchu-paisible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible"
                  :aria-expanded="menuOuvert === hopital.id"
                  :aria-controls="`menu-hopital-${hopital.id}`"
                  @click="basculerMenu(hopital.id)"
                >
                  <i class="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>
                  <span class="sr-only">Options — {{ hopital.acronyme || hopital.nom }}</span>
                </button>
                <template v-if="menuOuvert === hopital.id">
                  <div class="fixed inset-0" aria-hidden="true" @click="fermerMenu"></div>
                  <ul
                    :id="`menu-hopital-${hopital.id}`"
                    class="absolute bottom-12 right-0 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-lg"
                  >
                    <li>
                      <button type="button" class="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3.5 text-left font-medium hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none" :class="'text-slate-700'" @click="choisir(() => (modal = { hopital }))">
                        <i class="fa-solid fa-pen-to-square w-4" aria-hidden="true"></i>
                        Modifier l’hôpital
                      </button>
                    </li>
                    <li>
                      <button type="button" class="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3.5 text-left font-medium hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none" :class="'text-slate-700'" @click="choisir(() => photos[hopital.id].ouvrirSelecteur())">
                        <i class="fa-solid fa-camera w-4" aria-hidden="true"></i>
                        {{ hopital.image_url ? 'Changer la photo' : 'Ajouter une photo' }}
                      </button>
                    </li>
                    <li v-if="hopital.image_url">
                      <button type="button" class="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3.5 text-left font-medium hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none text-red-700" @click="choisir(() => photos[hopital.id].demanderRetrait())">
                        <i class="fa-solid fa-trash-can w-4" aria-hidden="true"></i>
                        Retirer la photo
                      </button>
                    </li>
                    <li class="border-t border-slate-100">
                      <button
                        type="button"
                        class="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3.5 text-left font-medium text-red-700 hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none"
                        @click="choisir(() => (aBasculer = hopital))"
                      >
                        <i class="fa-solid fa-ban w-4" aria-hidden="true"></i>
                        Désactiver l’hôpital
                      </button>
                    </li>
                  </ul>
                </template>
              </div>
            </li>
          </ul>
        </section>

        <details
          v-if="!chargement && !erreur"
          data-test="hopitaux-inactifs"
          class="bg-white border border-slate-200 rounded-2xl shadow-xs"
        >
          <summary ref="titreHopitauxInactifs" class="px-4 py-3 text-sm font-bold text-slate-700 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-[#122D5A]">
            Hôpitaux inactifs ({{ hopitauxInactifs.length }})
          </summary>
          <p v-if="hopitauxInactifs.length === 0" class="px-4 pb-4 text-xs text-slate-500">
            Aucun hôpital inactif.
          </p>
          <ul v-else class="divide-y divide-slate-100 border-t border-slate-100">
            <li
              v-for="hopital in hopitauxInactifs"
              :key="hopital.id"
              class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900">{{ afficher(hopital.nom) }}</p>
                <p class="text-xs text-slate-500">{{ afficher(hopital.acronyme) }}</p>
                <p v-if="formaterAdresse(hopital)" class="text-xs text-slate-400">{{ formaterAdresse(hopital) }}</p>
              </div>
              <button
                type="button"
                @click="aBasculer = hopital"
                class="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <i class="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
                <span>Réactiver</span>
              </button>
            </li>
          </ul>
        </details>

        <section aria-labelledby="titre-hopital-selectionne" class="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 id="titre-hopital-selectionne" class="text-base sm:text-lg font-semibold text-fchu-paisible">
            {{ hopitalSelectionne ? afficher(hopitalSelectionne.nom) : 'Emplacements' }}
          </h2>

          <p v-if="!hopitalSelectionne" class="mt-3 text-sm text-slate-600">
            Choisissez un hôpital dans la liste ci-dessus pour voir ses emplacements et ses plans d’étages.
          </p>
          <template v-else>
            <div role="tablist" aria-label="Gestion de l’hôpital" class="mt-4 flex gap-6 overflow-x-auto border-b border-slate-200">
              <button
                v-for="onglet in ONGLETS"
                :id="`onglet-${onglet.id}`"
                :key="onglet.id"
                type="button"
                role="tab"
                :aria-selected="ongletActif === onglet.id"
                :aria-controls="`panneau-${onglet.id}`"
                :tabindex="ongletActif === onglet.id ? 0 : -1"
                class="-mb-px min-h-11 cursor-pointer whitespace-nowrap border-b-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible"
                :class="ongletActif === onglet.id
                  ? 'border-fchu-paisible text-fchu-paisible'
                  : 'border-transparent text-slate-500 hover:text-slate-700'"
                @click="ongletActif = onglet.id"
                @keydown.right.prevent="changerOnglet(1)"
                @keydown.left.prevent="changerOnglet(-1)"
              >
                {{ onglet.libelle }}
              </button>
            </div>

            <div
              v-if="ongletActif === 'emplacements'"
              id="panneau-emplacements"
              role="tabpanel"
              aria-labelledby="onglet-emplacements"
              :aria-busy="chargementEmplacements"
              tabindex="0"
              class="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible"
            >
              <p v-if="chargementEmplacements" role="status" class="mt-3 text-sm text-slate-600">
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
            </div>
            <div
              v-else
              id="panneau-etages"
              role="tabpanel"
              aria-labelledby="onglet-etages"
              tabindex="0"
              class="mt-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible"
            >
              <GestionEtages :hopital="hopitalSelectionne" />
            </div>
          </template>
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
