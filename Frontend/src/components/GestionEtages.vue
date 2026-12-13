<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useEtagesStore } from '../stores/etages.js'
import { useToastStore } from '../stores/toast'
import { formaterAdresse } from '../utils/adresseHopital'
import EtageImageModal from './EtageImageModal.vue'
import ConfirmDeleteModal from './ConfirmDeleteModal.vue'

const props = defineProps({
  hopital: { type: Object, required: true },
})

const etagesStore = useEtagesStore()
const toast = useToastStore()

const selectedEtageForModal = ref(null)
const isEtageModalOpen = ref(false)
const isCreateEtageModalOpen = ref(false)
const isCreatingEtage = ref(false)
const createEtageError = ref('')
const etageABasculer = ref(null)
const createEtageForm = reactive({
  niveau: 0,
  nom: '',
})

const etagesActifs = computed(() => etagesStore.etages.filter((e) => e.actif !== false))
const etagesInactifs = computed(() => etagesStore.etages.filter((e) => e.actif === false))

function chargerEtages() {
  return etagesStore.fetchEtagesByHospital(props.hopital.id, true)
}

watch(() => props.hopital.id, chargerEtages, { immediate: true })

function openCreateEtageModal() {
  const niveaux = etagesStore.etages.map((e) => Number(e.niveau)).filter(Number.isInteger)
  createEtageForm.niveau = niveaux.length > 0 ? Math.max(...niveaux) + 1 : 0
  createEtageForm.nom = ''
  createEtageError.value = ''
  isCreateEtageModalOpen.value = true
}

function closeCreateEtageModal() {
  if (isCreatingEtage.value) return
  isCreateEtageModalOpen.value = false
  createEtageError.value = ''
}

async function submitCreateEtage() {
  if (isCreatingEtage.value) return
  createEtageError.value = ''
  isCreatingEtage.value = true
  try {
    await etagesStore.createEtage({
      hopital_id: props.hopital.id,
      niveau: Number(createEtageForm.niveau),
      nom: createEtageForm.nom.trim(),
    })
    isCreateEtageModalOpen.value = false
    toast.show(`L’étage « ${createEtageForm.nom.trim()} » a été créé.`)
  } catch (err) {
    createEtageError.value = err?.message || "Impossible de créer l'étage."
  } finally {
    isCreatingEtage.value = false
  }
}

const BASCULES_ETAGE = {
  desactiver: {
    titre: 'Désactiver cet étage ?',
    mot: 'DESACTIVER',
    bouton: 'Désactiver',
    succes: 'désactivé',
    consequences: [
      'L’étage disparaît de la carte et des plans publics.',
      'Son plan et ses repères d’emplacements sont conservés.',
    ],
  },
  reactiver: {
    titre: 'Réactiver cet étage ?',
    mot: 'REACTIVER',
    bouton: 'Réactiver',
    succes: 'réactivé',
    consequences: ['L’étage réapparaît sur la carte et dans les plans publics, avec son plan et ses repères.'],
  },
}
const basculeEtage = computed(() => BASCULES_ETAGE[etageABasculer.value?.actif === false ? 'reactiver' : 'desactiver'])

function basculerEtage() {
  return etagesStore.changerActif(etageABasculer.value.id, etageABasculer.value.actif === false)
}

function apresBasculeEtage() {
  toast.show(`L’étage « ${etageABasculer.value.nom} » a été ${basculeEtage.value.succes}.`)
}

function openEtageModal(etage) {
  selectedEtageForModal.value = etage
  isEtageModalOpen.value = true
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 class="text-sm font-bold text-slate-900">
          Étages — {{ hopital.acronyme }}
        </h3>
        <p class="text-xs text-slate-500">
          {{ etagesActifs.length }} étage{{ etagesActifs.length > 1 ? 's' : '' }} configuré{{ etagesActifs.length > 1 ? 's' : '' }} pour {{ hopital.nom }}
        </p>
      </div>
      <button
        type="button"
        data-test="bouton-ajouter-etage"
        @click="openCreateEtageModal"
        class="px-3.5 py-2 bg-fchu-paisible hover:bg-fchu-paisible-dark text-white font-semibold text-xs rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
      >
        <i class="fa-solid fa-plus text-[11px] text-fchu-espoir" aria-hidden="true"></i>
        <span>Ajouter un étage</span>
      </button>
    </div>

    <div v-if="etagesActifs.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      <div v-for="etage in etagesActifs" :key="etage.id"
        class="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
        <div
          class="relative h-44 bg-slate-100 flex items-center justify-center border-b border-slate-100 p-2 overflow-hidden">
          <img v-if="etage.image_url" :src="etage.image_url" :alt="etage.nom" class="w-full h-full object-contain"
            loading="lazy" />
          <div v-else class="text-center p-4 space-y-1">
            <i class="fa-solid fa-image text-slate-300 text-3xl"></i>
            <p class="text-xs font-semibold text-slate-500">Aucun plan configuré</p>
            <p class="text-[10px] text-slate-400">Grille architecturale affichée</p>
          </div>

          <span
            class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#122D5A]/90 text-white text-[10px] font-black tracking-wider">
            Niveau {{ etage.niveau }}
          </span>

          <span v-if="etage.image_url"
            class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-emerald-600/90 text-white text-[10px] font-bold flex items-center gap-1 shadow-2xs">
            <i class="fa-solid fa-cloud-arrow-up text-[9px]"></i>
            <span>En ligne</span>
          </span>
        </div>

        <div class="p-4 space-y-3 flex-1 flex flex-col justify-between">
          <div>
            <h4 class="text-sm font-bold text-slate-900 leading-snug">
              {{ etage.nom }}
            </h4>
            <p v-if="etage.description" class="text-xs text-slate-500 mt-1 line-clamp-2">
              {{ etage.description }}
            </p>
            <div class="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
              <i class="fa-solid fa-location-dot text-[#122D5A]"></i>
              <span>{{ etage.pins?.length || 0 }} emplacement(s) positionné(s)</span>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <button type="button" @click="openEtageModal(etage)"
              class="flex-1 px-3 py-2 bg-[#122D5A] hover:bg-[#0B1E3F] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs">
              <i class="fa-solid fa-cloud-arrow-up text-xs"></i>
              <span>{{ etage.image_url ? 'Changer le plan' : 'Téléverser un plan' }}</span>
            </button>
            <button
              type="button"
              @click="etageABasculer = etage"
              aria-label="Désactiver cet étage"
              title="Désactiver cet étage"
              class="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 text-slate-400 hover:text-red-600 transition-colors cursor-pointer flex items-center justify-center shrink-0"
            >
              <i class="fa-solid fa-ban text-xs" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="etagesStore.loading" role="status" class="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
      <i class="fa-solid fa-spinner fa-spin text-slate-400 text-xl" aria-hidden="true"></i>
      <p class="text-xs text-slate-500 font-medium">Chargement des étages...</p>
    </div>

    <div v-else data-test="aucun-etage" class="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
      <i class="fa-solid fa-layer-group text-slate-300 text-2xl" aria-hidden="true"></i>
      <div class="space-y-1">
        <p class="text-sm font-semibold text-slate-700">Aucun étage pour {{ hopital.acronyme }}</p>
        <p class="text-xs text-slate-500">Les étages de cet hôpital n’ont pas encore été créés.</p>
      </div>
      <button
        type="button"
        @click="openCreateEtageModal"
        class="px-4 py-2 bg-fchu-paisible hover:bg-fchu-paisible-dark text-white font-semibold text-xs rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
      >
        <i class="fa-solid fa-plus text-[11px] text-fchu-espoir" aria-hidden="true"></i>
        <span>Créer le premier étage</span>
      </button>
    </div>

    <details data-test="etages-inactifs" class="bg-white border border-slate-200 rounded-2xl shadow-xs">
      <summary class="px-4 py-3 text-sm font-bold text-slate-700 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-[#122D5A]">
        Étages inactifs ({{ etagesInactifs.length }})
      </summary>
      <p v-if="etagesInactifs.length === 0" class="px-4 pb-4 text-xs text-slate-500">
        Aucun étage inactif pour cet hôpital.
      </p>
      <ul v-else class="divide-y divide-slate-100 border-t border-slate-100">
        <li
          v-for="etage in etagesInactifs"
          :key="etage.id"
          class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900">{{ etage.nom }} · Niveau {{ etage.niveau }}</p>
            <p class="text-xs text-slate-500">{{ etage.acronyme }} — {{ etage.hopital_nom }}</p>
            <p v-if="formaterAdresse(etage)" class="text-xs text-slate-400">{{ formaterAdresse(etage) }}</p>
          </div>
          <button
            type="button"
            @click="etageABasculer = etage"
            class="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <i class="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
            <span>Réactiver</span>
          </button>
        </li>
      </ul>
    </details>

    <ConfirmDeleteModal
      :is-open="etageABasculer !== null"
      :title="basculeEtage.titre"
      :item-name="etageABasculer?.nom || ''"
      :item-details="etageABasculer ? `${etageABasculer.acronyme || hopital.acronyme || ''} — Niveau ${etageABasculer.niveau}` : ''"
      :consequences="basculeEtage.consequences"
      :confirm-word="basculeEtage.mot"
      :confirm-label="basculeEtage.bouton"
      reversible
      :on-confirm="basculerEtage"
      @deleted="apresBasculeEtage"
      @close="etageABasculer = null"
    />

    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition duration-150 ease-in"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isCreateEtageModalOpen"
          class="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          @keydown.esc.prevent="closeCreateEtageModal"
          @click.self="closeCreateEtageModal"
        >
          <div class="w-full max-w-md rounded-2xl bg-white shadow-2xl shadow-slate-950/20 border border-slate-200 overflow-hidden">
            <div class="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-fchu-paisible text-fchu-espoir text-sm">
                  <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                </div>
                <div class="min-w-0">
                  <h3 class="text-sm font-bold text-slate-900 truncate">Ajouter un étage</h3>
                  <p class="text-xs text-slate-500 truncate">
                    {{ hopital.acronyme }} — {{ hopital.nom }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                @click="closeCreateEtageModal"
                class="text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <i class="fa-solid fa-xmark text-sm" aria-hidden="true"></i>
              </button>
            </div>

            <form @submit.prevent="submitCreateEtage" class="p-6 space-y-4">
              <div>
                <label for="etage-niveau" class="block text-xs font-semibold text-slate-700 mb-1">
                  Niveau
                </label>
                <input
                  id="etage-niveau"
                  v-model.number="createEtageForm.niveau"
                  type="number"
                  step="1"
                  required
                  placeholder="Ex. 0 pour Rez-de-chaussée, -1 pour Sous-sol"
                  class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                />
                <p class="mt-1 text-[11px] text-slate-500">
                  Nombre entier : <code class="font-mono">-1</code> (sous-sol), <code class="font-mono">0</code> (rez-de-chaussée), <code class="font-mono">1</code>, <code class="font-mono">2</code>…
                </p>
              </div>

              <div>
                <label for="etage-nom" class="block text-xs font-semibold text-slate-700 mb-1">
                  Nom de l’étage
                </label>
                <input
                  id="etage-nom"
                  v-model="createEtageForm.nom"
                  type="text"
                  required
                  placeholder="Ex. Rez-de-chaussée, 2e étage — Chirurgie"
                  class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                />
              </div>

              <p
                v-if="createEtageError"
                role="alert"
                class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {{ createEtageError }}
              </p>

              <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  :disabled="isCreatingEtage"
                  @click="closeCreateEtageModal"
                  class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  :disabled="isCreatingEtage"
                  class="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-fchu-paisible hover:bg-fchu-paisible-dark transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <i v-if="isCreatingEtage" class="fa-solid fa-circle-notch fa-spin text-[11px]" aria-hidden="true"></i>
                  <span>{{ isCreatingEtage ? 'Création…' : 'Créer l’étage' }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <EtageImageModal
      :is-open="isEtageModalOpen"
      :etage="selectedEtageForModal"
      :hospital-name="hopital.acronyme"
      @close="isEtageModalOpen = false"
      @updated="chargerEtages"
    />
  </div>
</template>
