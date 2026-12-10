<template>
  <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div class="flex items-center gap-2.5 flex-wrap">
        <h3 class="text-sm sm:text-base font-semibold text-fchu-paisible">
          Filtres de recherche
        </h3>
        <span
          v-if="resultCount !== undefined"
          class="text-xs font-medium px-2 py-0.5 rounded bg-fchu-paisible-soft text-fchu-paisible tabular-nums"
        >
          {{ resultCount }} espace{{ resultCount > 1 ? 's' : '' }}
        </span>
        <span
          v-if="activeFiltersCount > 0"
          class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600"
        >
          {{ activeFiltersCount }} filtre{{ activeFiltersCount > 1 ? 's' : '' }} actif{{ activeFiltersCount > 1 ? 's' : '' }}
        </span>
      </div>
      <button
        type="button"
        :disabled="activeFiltersCount === 0"
        @click="$emit('reset')"
        class="text-xs font-medium transition-colors"
        :class="
          activeFiltersCount > 0
            ? 'text-slate-600 hover:text-fchu-paisible underline-offset-2 hover:underline cursor-pointer'
            : 'text-slate-300 cursor-not-allowed'
        "
      >
        Réinitialiser
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div>
        <label for="filter-search" class="block text-xs font-medium text-slate-700 mb-1.5">
          Recherche
        </label>
        <div class="relative">
          <i
            class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none"
            aria-hidden="true"
          ></i>
          <input
            id="filter-search"
            type="text"
            :value="searchQuery"
            @input="$emit('update:searchQuery', $event.target.value)"
            placeholder="Nom, local, secteur, établissement..."
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg pl-8.5 pr-8 py-2 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-fchu-paisible transition-colors"
          />
          <button
            v-if="searchQuery"
            type="button"
            aria-label="Effacer la recherche"
            @click="$emit('update:searchQuery', '')"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
          >
            <i class="fa-solid fa-xmark text-xs" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      <div>
        <label for="filter-hospital" class="block text-xs font-medium text-slate-700 mb-1.5">
          Établissement
        </label>
        <div class="relative">
          <select
            id="filter-hospital"
            :value="selectedHospital"
            @change="$emit('update:selectedHospital', $event.target.value)"
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer transition-colors pr-8 appearance-none"
          >
            <option value="">Tous les établissements ({{ totalPlotsCount }})</option>
            <option v-for="h in hospitalOptions" :key="h.code" :value="h.code">
              {{ h.label }} ({{ h.count }})
            </option>
          </select>
          <i
            class="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"
            aria-hidden="true"
          ></i>
        </div>
      </div>

      <div>
        <label for="filter-sector" class="block text-xs font-medium text-slate-700 mb-1.5">
          Secteur
        </label>
        <div class="relative">
          <select
            id="filter-sector"
            :value="modelValue.sector"
            @change="updateFilter('sector', $event.target.value)"
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer transition-colors pr-8 appearance-none"
          >
            <option value="">Tous les secteurs ({{ scopedPlotsCount }})</option>
            <option v-for="sec in availableSectors" :key="sec" :value="sec">
              {{ sec }} ({{ getSectorCount(sec) }})
            </option>
          </select>
          <i
            class="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"
            aria-hidden="true"
          ></i>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
      <div>
        <label class="text-xs font-medium text-slate-700 mb-1.5 flex items-center justify-between">
          <span>Dates souhaitées</span>
          <span v-if="hasActiveDateFilter" class="text-[11px] font-medium text-fchu-paisible">
            Actif
          </span>
        </label>
        <div class="filter-datepicker-wrapper">
          <VueDatePicker
            v-model="dateRangeModel"
            :range="{ noDisabledRange: false, partialRange: false }"
            :time-config="{ enableTimePicker: false }"
            :enable-time-picker="false"
            :format="formatRange"
            :min-date="today"
            placeholder="Choisir des dates"
            auto-apply
            :clearable="true"
          />
        </div>
      </div>

      <div>
        <label for="filter-availability" class="block text-xs font-medium text-slate-700 mb-1.5">
          Disponibilité
        </label>
        <div class="relative">
          <select
            id="filter-availability"
            :value="hasActiveDateFilter ? '' : modelValue.availability"
            @change="updateFilter('availability', $event.target.value)"
            :disabled="hasActiveDateFilter"
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer transition-colors pr-8 appearance-none disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <option v-if="hasActiveDateFilter" value="">Disponibles sur ces dates</option>
            <template v-else>
              <option value="">Tous les statuts</option>
              <option value="available">Disponibles seulement</option>
              <option value="reserved">Réservés / Occupés</option>
            </template>
          </select>
          <i
            class="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"
            aria-hidden="true"
          ></i>
        </div>
      </div>

      <div>
        <div class="flex justify-between items-center mb-1.5 gap-2">
          <label for="filter-max-price" class="text-xs font-medium text-slate-700">
            Budget maximum
          </label>
          <span class="text-xs font-semibold text-fchu-paisible tabular-nums">
            {{ maxPriceLabel }}
          </span>
        </div>
        <input
          id="filter-max-price"
          type="range"
          :min="minRange"
          :max="maxRange"
          :step="stepValue"
          :value="sliderValue"
          @input="handlePriceInput(Number($event.target.value))"
          class="custom-range-slider w-full h-2 rounded-lg cursor-pointer transition-all"
          :style="{
            background: `linear-gradient(to right, #122D5A 0%, #122D5A ${progressPercent}, #e2e8f0 ${progressPercent}, #e2e8f0 100%)`,
          }"
        />
        <div class="flex justify-between text-[11px] text-slate-400 mt-1 tabular-nums">
          <span>{{ Number(minRange).toLocaleString('fr-CA') }} $</span>
          <span>{{ Number(maxRange).toLocaleString('fr-CA') }} $</span>
        </div>
      </div>

      <div>
        <label for="filter-sort" class="block text-xs font-medium text-slate-700 mb-1.5">
          Trier par
        </label>
        <div class="relative">
          <select
            id="filter-sort"
            :value="modelValue.sortBy || ''"
            @change="updateFilter('sortBy', $event.target.value)"
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer transition-colors pr-8 appearance-none"
          >
            <option value="">Ordre par défaut</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
            <option value="name-asc">Nom (A → Z)</option>
          </select>
          <i
            class="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"
            aria-hidden="true"
          ></i>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { VueDatePicker } from '@vuepic/vue-datepicker'
import '@vuepic/vue-datepicker/dist/main.css'
import { usePlotsStore } from '../stores/plots.js'

const props = defineProps({
  modelValue: {
    type: Object,
    required: true,
  },
  plots: {
    type: Array,
    default: () => [],
  },
  hospitals: {
    type: Array,
    default: () => [],
  },
  selectedHospital: {
    type: String,
    default: '',
  },
  searchQuery: {
    type: String,
    default: '',
  },
  resultCount: {
    type: Number,
    default: undefined,
  },
})

const emit = defineEmits(['update:modelValue', 'update:selectedHospital', 'update:searchQuery', 'reset'])

const plotsStore = usePlotsStore()

const today = new Date()
const minRange = 0

const hasActiveDateFilter = computed(() => {
  const range = props.modelValue?.dateRange
  return Array.isArray(range) && Boolean(range[0]) && Boolean(range[1])
})

const dateRangeModel = computed({
  get: () => props.modelValue?.dateRange ?? null,
  set: (val) => updateFilter('dateRange', val),
})

function formatRange(dates) {
  if (!dates) return ''
  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (Array.isArray(dates)) {
    if (dates[0] && dates[1]) return `${fmt(dates[0])} au ${fmt(dates[1])}`
    if (dates[0]) return fmt(dates[0])
    return ''
  }
  return fmt(dates)
}

const allPlots = computed(() => {
  if (props.plots && props.plots.length > 0) return props.plots
  if (plotsStore.plots && plotsStore.plots.length > 0) return plotsStore.plots
  return []
})

const totalPlotsCount = computed(() => allPlots.value.length)

const hospitalScopedPlots = computed(() => {
  if (!props.selectedHospital) return allPlots.value
  return allPlots.value.filter((p) => p.hospital === props.selectedHospital)
})

const scopedPlotsCount = computed(() => hospitalScopedPlots.value.length)

const hospitalOptions = computed(() => {
  if (props.hospitals && props.hospitals.length > 0) {
    return props.hospitals.map((h) => {
      const code = h.code || h.acronyme
      const count = allPlots.value.filter((p) => p.hospital === code).length
      const shortName = h.shortName || h.nom_court || h.name || h.nom || code
      const label = shortName === code ? code : `${code} — ${shortName}`
      return { code, label, count }
    })
  }
  const codes = [...new Set(allPlots.value.map((p) => p.hospital).filter(Boolean))].sort()
  return codes.map((code) => ({
    code,
    label: code,
    count: allPlots.value.filter((p) => p.hospital === code).length,
  }))
})

const maxRange = computed(() => {
  if (allPlots.value.length === 0) return 100000
  const highest = Math.max(...allPlots.value.map((p) => Number(p.price) || 0), 10000)
  if (highest <= 50000) return Math.ceil(highest / 5000) * 5000
  if (highest <= 250000) return Math.ceil(highest / 10000) * 10000
  return Math.ceil(highest / 25000) * 25000
})

const stepValue = computed(() => {
  if (maxRange.value <= 25000) return 500
  if (maxRange.value <= 100000) return 1000
  if (maxRange.value <= 500000) return 5000
  return 10000
})

const sliderValue = computed(() => {
  const current = props.modelValue?.maxPrice
  if (current === null || current === undefined || current === '') {
    return maxRange.value
  }
  return Math.min(maxRange.value, Math.max(minRange, Number(current)))
})

const maxPriceLabel = computed(() => {
  const current = props.modelValue?.maxPrice
  if (current === null || current === undefined || current === '' || Number(current) >= maxRange.value) {
    return 'Tous les prix'
  }
  return `${Number(current).toLocaleString('fr-CA')} $ CAD`
})

const progressPercent = computed(() => {
  const max = maxRange.value
  if (max <= minRange) return '100%'
  const percent = Math.min(100, Math.max(0, ((sliderValue.value - minRange) / (max - minRange)) * 100))
  return `${percent}%`
})

const availableSectors = computed(() => {
  const sectors = hospitalScopedPlots.value.map((p) => p.sector).filter(Boolean)
  return [...new Set(sectors)].sort((a, b) => a.localeCompare(b, 'fr'))
})

function getSectorCount(sectorName) {
  return hospitalScopedPlots.value.filter(
    (p) => p.sector && p.sector.toLowerCase() === sectorName.toLowerCase(),
  ).length
}

const activeFiltersCount = computed(() => {
  let count = 0
  if (props.searchQuery && props.searchQuery.trim()) count += 1
  if (props.selectedHospital) count += 1
  if (props.modelValue?.sector) count += 1
  if (hasActiveDateFilter.value) {
    count += 1
  } else if (props.modelValue?.availability) {
    count += 1
  }
  if (
    props.modelValue?.maxPrice !== null &&
    props.modelValue?.maxPrice !== undefined &&
    Number(props.modelValue.maxPrice) < maxRange.value
  ) {
    count += 1
  }
  if (props.modelValue?.sortBy) count += 1
  return count
})

function handlePriceInput(val) {
  updateFilter('maxPrice', val >= maxRange.value ? null : val)
}

function updateFilter(key, value) {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: value,
  })
}
</script>

<style scoped>
.custom-range-slider {
  -webkit-appearance: none;
  appearance: none;
  outline: none;
}

.custom-range-slider:focus {
  outline: none;
}

.custom-range-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  border: 2.5px solid #122D5A;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.25), 0 1px 2px -1px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.custom-range-slider::-webkit-slider-thumb:hover {
  transform: scale(1.15);
  border-color: #C43DF2;
  box-shadow: 0 2px 6px 0 rgba(18, 45, 90, 0.35);
}

.custom-range-slider::-webkit-slider-thumb:active {
  transform: scale(1.25);
  background: #EEF3FA;
  border-color: #122D5A;
}

.custom-range-slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  border: 2.5px solid #122D5A;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.25), 0 1px 2px -1px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.custom-range-slider::-moz-range-thumb:hover {
  transform: scale(1.15);
  border-color: #C43DF2;
  box-shadow: 0 2px 6px 0 rgba(18, 45, 90, 0.35);
}

.custom-range-slider::-moz-range-thumb:active {
  transform: scale(1.25);
  background: #EEF3FA;
  border-color: #122D5A;
}

.custom-range-slider::-moz-range-track {
  background: transparent;
  height: 8px;
  border-radius: 8px;
}

:deep(.filter-datepicker-wrapper) {
  --dp-primary-color: #122D5A;
  --dp-primary-text-color: #ffffff;
  --dp-border-radius: 0.75rem;
  --dp-font-size: 0.75rem;
}

:deep(.dp__input) {
  background-color: #f8fafc;
  border-color: #e2e8f0;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  padding: 0.5rem 0.75rem 0.5rem 2.25rem;
  color: #1e293b;
  font-weight: 400;
  font-family: inherit;
  box-shadow: none;
}

:deep(.dp__input:hover) {
  border-color: #cbd5e1;
}

:deep(.dp__input:focus) {
  border-color: #122D5A;
  background-color: #ffffff;
  outline: none;
}

:deep(.dp__icon) {
  color: #122D5A;
}
</style>
