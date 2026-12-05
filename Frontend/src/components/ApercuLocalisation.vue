<script setup>
import { computed } from 'vue'

const props = defineProps({
  localisation: { type: Object, default: null },
  chargement: { type: Boolean, default: false },
  erreur: { type: String, default: '' },
})

const formatCoordonnee = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 5 })

// Codes de source renvoyés par le géocodage du serveur (Backend/src/utils/geocodage.mjs).
const ATTRIBUTIONS = {
  'adresses-quebec': 'Source : Adresses Québec, MRNF.',
  openstreetmap: '© les contributeurs d’OpenStreetMap (via RNCan).',
  rncan: 'Source : Ressources naturelles Canada (Geolocator).',
}

const attribution = computed(() => ATTRIBUTIONS[props.localisation?.source] ?? '')

const lienCarte = computed(() => {
  if (!props.localisation) return ''
  const { latitude, longitude } = props.localisation
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`
})
</script>

<template>
  <div aria-live="polite" class="mt-2 text-sm">
    <p v-if="chargement" role="status" class="text-slate-600">Recherche de l’adresse…</p>
    <p v-else-if="erreur" role="alert" class="text-red-700">{{ erreur }}</p>
    <div v-else-if="localisation" class="rounded-lg border border-teal-200 bg-teal-50 p-3 text-slate-800">
      <p class="font-medium">Position trouvée</p>
      <p class="mt-1">{{ localisation.adresseTrouvee }}</p>
      <p class="mt-1 text-xs text-slate-600">
        Latitude {{ formatCoordonnee.format(localisation.latitude) }}, longitude
        {{ formatCoordonnee.format(localisation.longitude) }}
      </p>
      <a :href="lienCarte" target="_blank" rel="noopener noreferrer" class="mt-1 inline-block text-teal-800 underline">
        Voir sur la carte OpenStreetMap
        <span class="sr-only">(nouvel onglet)</span>
      </a>
      <p v-if="attribution" class="mt-1 text-xs text-slate-500">{{ attribution }}</p>
    </div>
  </div>
</template>
