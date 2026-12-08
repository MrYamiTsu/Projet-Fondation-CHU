<template>
  <section class="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 flex flex-col gap-5">
    <!-- En-tête de la carte -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 class="text-base sm:text-lg font-semibold text-fchu-paisible">
          Carte des sites &amp; Plans d'étages
        </h3>
        <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
          Réseau hospitalier du CHU de Québec &bull; Université Laval
        </p>
      </div>

      <!-- Contrôles d'état / Zoom -->
      <div class="flex items-center gap-2 flex-wrap">
        <template v-if="activeHospital">
          <div class="flex items-center gap-2 bg-fchu-paisible-soft border border-fchu-paisible/20 text-fchu-paisible px-3 py-1.5 rounded-lg text-xs font-medium">
            <span>Site ciblé : <strong>{{ activeHospital }}</strong></span>
            <button
              @click="resetSelection"
              class="ml-1 text-fchu-paisible hover:text-fchu-paisible-dark p-0.5 rounded cursor-pointer"
              title="Désélectionner"
            >
              ✕
            </button>
          </div>
          <button
            @click="resetSelection"
            class="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs rounded-lg border border-slate-300 transition-colors cursor-pointer"
            title="Revenir à la vue générale de Québec"
          >
            Vue globale de Québec
          </button>
        </template>
        <template v-else>
          <span class="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
            {{ hospitals.length }} sites à Québec
          </span>
        </template>
      </div>
    </div>

    <!-- 1. Carte géographique Leaflet permanente (Québec) -->
    <div class="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
      <div
        ref="mapContainer"
        class="w-full h-[260px] sm:h-[340px] lg:h-[380px] z-0"
      ></div>

      <!-- Bouton reset flottant si zoomé -->
      <button
        v-if="activeHospital"
        @click="resetSelection"
        class="absolute top-3 right-3 z-[400] bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-md border border-slate-300 shadow-sm text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        title="Dézoomer"
      >
        <i class="fa-solid fa-magnifying-glass-minus text-[#122D5A]"></i>
        <span>Vue globale</span>
      </button>
    </div>

    <!-- 2. Grille des cartes des établissements hospitaliers -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-medium text-slate-600">
          Sélectionner un établissement hospitalier
        </span>
        <button
          v-if="activeHospital"
          @click="resetSelection"
          class="text-xs font-medium text-[#122D5A] hover:underline cursor-pointer"
        >
          Voir tous les sites
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          v-for="hospital in hospitals"
          :key="hospital.code"
          type="button"
          @click="selectHospital(hospital.code)"
          :class="[
            'text-left rounded-xl border transition-all cursor-pointer overflow-hidden flex flex-col justify-between bg-white',
            activeHospital === hospital.code
              ? 'border-[#122D5A] ring-2 ring-[#122D5A]/20 shadow-sm'
              : 'border-slate-200 hover:border-slate-300 hover:shadow-xs',
          ]"
        >
          <!-- Image supérieure -->
          <div class="relative h-28 w-full overflow-hidden bg-slate-100">
            <img
              v-if="hospital.image"
              :src="hospital.image"
              :alt="hospital.name"
              class="w-full h-full object-cover"
              loading="lazy"
            />
            <div v-else class="w-full h-full flex items-center justify-center text-[#122D5A]/40" aria-hidden="true">
              <i :class="[hospital.icon, 'text-3xl']"></i>
            </div>
            <div class="absolute top-2 left-2 flex items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-md bg-[#122D5A] text-white text-[11px] font-bold shadow-xs">
                {{ hospital.displayCode || hospital.code }}
              </span>
            </div>
            <div
              v-if="activeHospital === hospital.code"
              class="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold shadow-xs flex items-center gap-1"
            >
              <i class="fa-solid fa-check text-[9px]"></i>
              <span>Sélectionné</span>
            </div>
          </div>

          <!-- Contenu descriptif -->
          <div class="p-3.5 flex-1 flex flex-col justify-between gap-2">
            <div>
              <h4 class="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                {{ hospital.shortName || hospital.name }}
              </h4>
              <p class="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                {{ hospital.specialty }}
              </p>
            </div>

            <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
              <span class="text-slate-500 font-medium">
                {{ hospital.city }}
              </span>
              <span class="font-bold text-[#122D5A]">
                {{ getPlotsCount(hospital.code) }} espaces
              </span>
            </div>
          </div>
        </button>
      </div>
    </div>

    <!-- 3. Panneau du plan d'étage (affiché sous les cartes quand un hôpital est sélectionné) -->
    <Transition name="panel-reveal">
      <div v-if="activeHospital">
        <FloorPlanView
          :hospital-code="activeHospital"
          :hospital-info="activeHospitalInfo"
          :etages="etagesStore.etages"
          :current-etage="etagesStore.currentEtage"
          :selected-pin="etagesStore.selectedPin"
          :date-range="dateRange"
          @update:date-range="$emit('update:date-range', $event)"
          @select-etage="etagesStore.selectEtage"
          @select-pin="etagesStore.selectPin"
          @view-plot="handlePlotSelect"
          @close="resetSelection"
        />
      </div>
    </Transition>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import FloorPlanView from './FloorPlanView.vue'
import { usePlotsStore } from '../stores/plots.js'
import { useEtagesStore } from '../stores/etages.js'
import { estPlacable } from '../utils/hopitauxCarte.js'
import { echapperHtml } from '../utils/echapperHtml.js'

const props = defineProps({
  hospitals: { type: Array, required: true },
  pins: { type: Array, default: () => [] },
  activeHospital: { type: String, default: '' },
  searchQuery: { type: String, default: '' },
  dateRange: { type: Array, default: () => [] },
})

const emit = defineEmits(['select-hospital', 'update:searchQuery', 'update:date-range', 'select-plot'])

const plotsStore = usePlotsStore()
const etagesStore = useEtagesStore()

const mapContainer = ref(null)
let map = null
let markers = {}
let resizeObserver = null

const QUEBEC_CENTER = [46.8035, -71.253]
const QUEBEC_DEFAULT_ZOOM = 11.5

function getHospitalsBounds() {
  const coords = props.hospitals.filter(estPlacable).map((h) => [h.lat, h.lng])
  return coords.length > 0 ? L.latLngBounds(coords) : null
}

function fitAllHospitals(animate = false) {
  if (!map) return
  const bounds = getHospitalsBounds()
  if (!bounds) return
  try {
    if (animate && typeof map.flyToBounds === 'function') {
      map.flyToBounds(bounds, { paddingTopLeft: [50, 55], paddingBottomRight: [50, 35], maxZoom: 12, duration: 1.0 })
    } else {
      map.fitBounds(bounds, { paddingTopLeft: [50, 55], paddingBottomRight: [50, 35], maxZoom: 12, animate: false })
    }
  } catch {
    map.setView(QUEBEC_CENTER, QUEBEC_DEFAULT_ZOOM)
  }
}

const activeHospitalInfo = computed(() => {
  if (!props.activeHospital) return null
  return props.hospitals.find((h) => h.code === props.activeHospital) || { name: props.activeHospital }
})

function trouverHopital(code) {
  return props.hospitals.find((h) => h.code === code)
}

function getPlotsCount(code) {
  if (!plotsStore.plots || !Array.isArray(plotsStore.plots)) return 0
  return plotsStore.plots.filter((p) => p.hospital === code).length
}

function buildMarkerHtml(code, isActive) {
  const bg = '#122D5A'
  const border = isActive ? '#31F5FF' : '#ffffff'

  return `
    <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%); cursor:pointer;">
      <div style="
        display:flex; align-items:center; gap:5px;
        background: ${bg};
        color: white;
        padding: 4px 9px;
        border-radius: 6px;
        font-weight: 700;
        font-size: 11px;
        font-family: inherit;
        border: 2px solid ${border};
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        white-space: nowrap;
      ">
        <i class="fa-solid fa-hospital" style="font-size: 10px; color: ${isActive ? '#31F5FF' : '#cbd5e1'};"></i>
        <span>${echapperHtml(code)}</span>
      </div>
      <div style="
        width: 0; height: 0;
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-top: 6px solid ${border};
        margin-top: -1px;
      "></div>
    </div>
  `
}

function getHospitalLabel(code) {
  const h = props.hospitals.find((item) => item.code === code)
  return h?.displayCode || code
}

function updateMarkerIcons() {
  for (const code of Object.keys(markers)) {
    const isActive = props.activeHospital === code
    const icon = L.divIcon({
      className: 'custom-hospital-marker',
      html: buildMarkerHtml(getHospitalLabel(code), isActive),
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, -32],
    })
    markers[code].setIcon(icon)
    markers[code].setZIndexOffset(isActive ? 1000 : 0)
  }
}

function initMap() {
  if (!mapContainer.value) return
  destroyMap()

  map = L.map(mapContainer.value, {
    center: QUEBEC_CENTER,
    zoom: QUEBEC_DEFAULT_ZOOM,
    zoomControl: true,
  })

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributeurs',
  }).addTo(map)

  placerMarqueurs()

  if (window.ResizeObserver && mapContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      map?.invalidateSize()
    })
    resizeObserver.observe(mapContainer.value)
  }

  nextTick(() => {
    setTimeout(() => {
      map?.invalidateSize()
      if (props.activeHospital) {
        flyToHospital(props.activeHospital)
      } else {
        fitAllHospitals(false)
      }
    }, 200)
  })
}

function placerMarqueurs() {
  Object.values(markers).forEach((marker) => marker.remove())
  markers = {}
  if (!map) return

  props.hospitals.filter(estPlacable).forEach((hospital) => {
    const icon = L.divIcon({
      className: 'custom-hospital-marker',
      html: buildMarkerHtml(hospital.displayCode || hospital.code, props.activeHospital === hospital.code),
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, -32],
    })

    const marker = L.marker([hospital.lat, hospital.lng], { icon }).addTo(map)
    const count = getPlotsCount(hospital.code)

    const popupHtml = `
      <div style="padding: 2px; font-family: inherit; font-size: 12px;">
        <strong style="color: #122D5A; font-size: 13px;">${echapperHtml(hospital.shortName || hospital.name)}</strong>
        <p style="color: #64748b; margin: 2px 0 6px 0; font-size: 11px;">${echapperHtml(hospital.address)}</p>
        <span style="font-weight: bold; color: #059669;">${count} espaces disponibles</span>
      </div>
    `
    marker.bindPopup(popupHtml)

    marker.on('click', () => {
      selectHospital(hospital.code)
    })

    markers[hospital.code] = marker
  })
}

function destroyMap() {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (map) {
    try {
      map.off()
      map.remove()
    } catch {}
    map = null
  }
  if (mapContainer.value && mapContainer.value._leaflet_id) {
    delete mapContainer.value._leaflet_id
  }
  markers = {}
}

function flyToHospital(code) {
  if (!map) return
  const hospital = trouverHopital(code)
  if (hospital && estPlacable(hospital)) {
    map.flyTo([hospital.lat, hospital.lng], hospital.zoom || 15.5, { duration: 1.2 })
  }
}

function flyToDefault() {
  if (!map) return
  map.closePopup()
  fitAllHospitals(true)
}

function selectHospital(code) {
  if (props.activeHospital === code) {
    resetSelection()
  } else {
    emit('select-hospital', code)
    etagesStore.fetchEtagesByHospital(code)
    flyToHospital(code)
    updateMarkerIcons()
  }
}

function resetSelection() {
  emit('select-hospital', '')
  flyToDefault()
  updateMarkerIcons()
}

function handlePlotSelect(plotId) {
  emit('select-plot', plotId)
}

watch(
  () => props.activeHospital,
  (newVal) => {
    updateMarkerIcons()
    if (newVal) {
      etagesStore.fetchEtagesByHospital(newVal)
      flyToHospital(newVal)
    } else {
      flyToDefault()
    }
  }
)

watch(
  () => props.hospitals,
  () => {
    placerMarqueurs()
    if (props.activeHospital) flyToHospital(props.activeHospital)
  }
)

onMounted(() => {
  initMap()
  if (props.activeHospital) {
    etagesStore.fetchEtagesByHospital(props.activeHospital)
  }
})

onBeforeUnmount(() => {
  destroyMap()
})
</script>

<style>
.leaflet-popup-content-wrapper {
  border-radius: 8px !important;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
  border: 1px solid #e2e8f0;
}
</style>
