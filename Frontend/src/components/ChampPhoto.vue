<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { TYPES_PHOTO, TAILLE_MAX_PHOTO_MO } from '../utils/validationHopital'

const props = defineProps({
  id: { type: String, required: true },
  libelle: { type: String, required: true },
  aide: { type: String, default: '' },
  erreur: { type: String, default: '' },
})

const fichier = defineModel({ type: File, default: null })
const champ = ref(null)
const apercu = ref('')

const formatKo = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 })
const formatMo = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 1 })

const apercuVisible = computed(() => Boolean(apercu.value && !props.erreur))

const description = computed(() => {
  if (apercuVisible.value) return undefined
  if (props.erreur) return `${props.id}-erreur`
  return [props.aide && `${props.id}-aide`, `${props.id}-formats`].filter(Boolean).join(' ')
})

const taille = computed(() => {
  const octets = fichier.value?.size ?? 0
  if (octets < 1024 * 1024) return `${formatKo.format(Math.max(1, octets / 1024))} Ko`
  return `${formatMo.format(octets / (1024 * 1024))} Mo`
})

function libererApercu() {
  if (apercu.value) URL.revokeObjectURL(apercu.value)
  apercu.value = ''
}

watch(fichier, (nouveau) => {
  libererApercu()
  if (nouveau) apercu.value = URL.createObjectURL(nouveau)
  else if (champ.value) champ.value.value = ''
})

onBeforeUnmount(libererApercu)

function choisir(event) {
  fichier.value = event.target.files?.[0] ?? null
}

function ouvrirSelecteur() {
  champ.value.click()
}

async function retirer() {
  fichier.value = null
  await nextTick()
  champ.value.focus()
}
</script>

<template>
  <div>
    <label :id="`${id}-libelle`" :for="id" class="mb-1 block text-sm font-medium">{{ libelle }}</label>
    <p v-if="aide" :id="`${id}-aide`" class="mb-2 text-xs text-slate-500">{{ aide }}</p>
    <input
      :id="id"
      ref="champ"
      type="file"
      class="peer sr-only"
      :accept="TYPES_PHOTO.join(',')"
      :tabindex="apercuVisible ? -1 : undefined"
      :aria-labelledby="`${id}-libelle`"
      :aria-invalid="Boolean(erreur)"
      :aria-describedby="description"
      @change="choisir"
      @keydown.enter.prevent="ouvrirSelecteur"
    >
    <label
      v-if="!apercuVisible"
      :for="id"
      class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center peer-focus-visible:ring-2 peer-focus-visible:ring-fchu-paisible peer-focus-visible:ring-offset-2 motion-safe:transition-colors"
      :class="erreur ? 'border-red-600 bg-red-50/50' : 'border-slate-300 bg-slate-50 hover:border-fchu-paisible hover:bg-fchu-paisible-soft/60'"
    >
      <span
        class="flex size-11 items-center justify-center rounded-xl border border-fchu-paisible/20 bg-fchu-paisible/10 text-fchu-paisible"
        aria-hidden="true"
      >
        <i class="fa-solid fa-camera"></i>
      </span>
      <span class="text-sm font-semibold text-slate-800">Cliquez pour choisir une photo</span>
      <span :id="`${id}-formats`" class="text-xs text-slate-500">
        JPEG, PNG ou WebP, {{ TAILLE_MAX_PHOTO_MO }} Mo au maximum
      </span>
    </label>

    <div v-else class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <img
        :src="apercu"
        :alt="`Aperçu de la photo choisie : ${fichier.name}`"
        class="aspect-video w-full object-cover"
      >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-slate-800">{{ fichier.name }}</p>
          <p class="text-xs text-slate-500">{{ taille }}</p>
        </div>
        <div class="flex gap-2">
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            @click="ouvrirSelecteur"
          >
            Changer<span class="sr-only"> la photo</span>
          </button>
          <button
            type="button"
            class="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            @click="retirer"
          >
            Retirer<span class="sr-only"> la photo</span>
          </button>
        </div>
      </div>
    </div>

    <div v-if="erreur" class="mt-1 flex items-start justify-between gap-3">
      <p :id="`${id}-erreur`" class="text-sm text-red-700">{{ erreur }}</p>
      <button
        v-if="fichier"
        type="button"
        class="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50"
        @click="retirer"
      >
        Retirer<span class="sr-only"> la photo</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
button:focus-visible {
  outline: 2px solid var(--color-fchu-paisible);
  outline-offset: 2px;
}
</style>
