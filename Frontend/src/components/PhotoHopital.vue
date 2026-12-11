<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useHopitauxStore } from '../stores/hopitaux'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { validerPhoto, TYPES_PHOTO } from '../utils/validationHopital'
import ConfirmDeleteModal from './ConfirmDeleteModal.vue'

const props = defineProps({
  hopital: { type: Object, required: true },
})

const store = useHopitauxStore()
const auth = useAuthStore()
const toast = useToastStore()

const selecteur = ref(null)
const boutonEnregistrer = ref(null)
const boutonRetirer = ref(null)
const photo = ref(null)
const apercu = ref('')
const erreur = ref('')
const sessionExpiree = ref(false)
const envoiEnCours = ref(false)
const confirmationOuverte = ref(false)

const idDeclencheur = computed(() => `photo-hopital-${props.hopital.id}`)
const idErreur = computed(() => `${idDeclencheur.value}-erreur`)
const descriptionErreur = computed(() => (erreur.value ? idErreur.value : undefined))
const nomCourt = computed(() => props.hopital.acronyme || props.hopital.nom)

function afficherErreur(message, status) {
  erreur.value = message
  sessionExpiree.value = status === 401
}

function definirPhoto(fichier) {
  if (apercu.value) URL.revokeObjectURL(apercu.value)
  photo.value = fichier
  apercu.value = fichier ? URL.createObjectURL(fichier) : ''
}

onBeforeUnmount(() => definirPhoto(null))

async function rendreFocus() {
  await nextTick()
  document.getElementById(idDeclencheur.value)?.focus()
}

function ouvrirSelecteur() {
  selecteur.value.click()
}

async function choisir(event) {
  const fichier = event.target.files?.[0]
  event.target.value = ''
  if (!fichier) return

  const message = validerPhoto(fichier)
  afficherErreur(message ?? '')
  if (message) return

  definirPhoto(fichier)
  await nextTick()
  boutonEnregistrer.value.focus()
}

function annuler() {
  definirPhoto(null)
  afficherErreur('')
  rendreFocus()
}

async function enregistrer() {
  if (envoiEnCours.value) return

  envoiEnCours.value = true
  try {
    await store.televerserPhoto(props.hopital.id, photo.value)
    definirPhoto(null)
    afficherErreur('')
    toast.show(`Photo enregistrée — ${props.hopital.nom}`)
    rendreFocus()
  } catch (cause) {
    afficherErreur(cause.message, cause.status)
  } finally {
    envoiEnCours.value = false
  }
}

function retirer() {
  return store.retirerPhoto(props.hopital.id)
}

function apresRetrait() {
  toast.show(`Photo retirée — ${props.hopital.nom}`)
  rendreFocus()
}

function fermerConfirmation() {
  confirmationOuverte.value = false
  if (props.hopital.image_url) boutonRetirer.value?.focus()
}
</script>

<template>
  <div class="relative h-28 w-full overflow-hidden rounded-t-xl bg-slate-100" :aria-busy="envoiEnCours">
    <img
      v-if="apercu"
      :src="apercu"
      :alt="`Aperçu de la nouvelle photo de ${hopital.nom}`"
      class="h-full w-full object-cover"
    >
    <img
      v-else-if="hopital.image_url"
      :src="hopital.image_url"
      :alt="`Photo de ${hopital.nom}`"
      class="h-full w-full object-cover"
      loading="lazy"
    >
    <div v-else class="flex h-full w-full items-center justify-center text-fchu-paisible/40" aria-hidden="true">
      <i class="fa-solid fa-hospital text-3xl"></i>
    </div>

    <span
      v-if="hopital.acronyme"
      class="absolute left-2 top-2 rounded-md bg-fchu-paisible px-2 py-0.5 text-[11px] font-bold text-white shadow-xs"
    >
      {{ hopital.acronyme }}
    </span>

    <div
      v-if="envoiEnCours"
      role="status"
      class="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-white/70 text-sm font-semibold text-fchu-paisible"
    >
      <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
      Envoi de la photo…
    </div>
  </div>

  <form v-if="photo" class="relative z-10 flex flex-wrap gap-2 px-3 pt-2.5" @submit.prevent="enregistrer">
    <button
      ref="boutonEnregistrer"
      type="submit"
      :disabled="envoiEnCours"
      :aria-describedby="descriptionErreur"
      class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible disabled:opacity-50 border-fchu-paisible bg-fchu-paisible text-white hover:bg-fchu-paisible-dark"
    >
      Enregistrer<span class="sr-only"> la photo — {{ nomCourt }}</span>
    </button>
    <button
      type="button"
      :disabled="envoiEnCours"
      class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible disabled:opacity-50 border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
      @click="annuler"
    >
      Annuler
    </button>
  </form>
  <div v-else class="relative z-10 flex flex-wrap gap-2 px-3 pt-2.5">
    <button
      :id="idDeclencheur"
      type="button"
      :aria-describedby="descriptionErreur"
      class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible disabled:opacity-50 border-slate-300 bg-white text-fchu-paisible hover:bg-slate-50"
      @click="ouvrirSelecteur"
    >
      <i class="fa-solid fa-camera" aria-hidden="true"></i>
      {{ hopital.image_url ? 'Changer la photo' : 'Ajouter une photo' }}<span class="sr-only"> — {{ nomCourt }}</span>
    </button>
    <button
      v-if="hopital.image_url"
      ref="boutonRetirer"
      type="button"
      class="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fchu-paisible disabled:opacity-50 border-red-200 bg-white text-red-700 hover:bg-red-50"
      @click="confirmationOuverte = true"
    >
      <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
      Retirer la photo<span class="sr-only"> — {{ nomCourt }}</span>
    </button>
  </div>

  <input
    ref="selecteur"
    type="file"
    hidden
    :accept="TYPES_PHOTO.join(',')"
    @change="choisir"
  >

  <div v-if="erreur" :id="idErreur" role="alert" class="relative z-10 px-3 pt-2 text-sm text-red-700">
    <p>{{ erreur }}</p>
    <button v-if="sessionExpiree" type="button" class="mt-1 underline" @click="auth.openLogin()">
      Se reconnecter
    </button>
  </div>

  <ConfirmDeleteModal
    :is-open="confirmationOuverte"
    title="Retirer la photo de cet hôpital ?"
    :item-name="`Photo de ${hopital.nom}`"
    :consequences="[
      'La photo sera supprimée du stockage d’images.',
      'La carte de l’accueil n’affichera plus cette photo.',
    ]"
    confirm-word="RETIRER"
    :on-confirm="retirer"
    @deleted="apresRetrait"
    @close="fermerConfirmation"
  />
</template>
