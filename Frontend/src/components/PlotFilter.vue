<template>
  <div class="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div class="flex items-center gap-2.5">
        <h3 class="text-sm sm:text-base font-semibold text-fchu-paisible">
          Filtres de recherche
        </h3>
        <span v-if="resultCount !== undefined"
          class="text-xs font-medium px-2 py-0.5 rounded bg-fchu-paisible-soft text-fchu-paisible">
          {{ resultCount }} espace{{ resultCount > 1 ? 's' : '' }}
        </span>
      </div>
      <button @click="$emit('reset')"
        class="text-xs font-medium text-slate-500 hover:text-fchu-paisible underline-offset-2 hover:underline transition-colors cursor-pointer">
        Réinitialiser
      </button>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1.5 flex items-center justify-between">
          <span>Dates souhaitées</span>
          <span v-if="hasActiveDateFilter" class="text-[11px] font-medium text-fchu-paisible">
            Actif
          </span>
        </label>
        <div class="filter-datepicker-wrapper">
          <VueDatePicker v-model="dateRangeModel" :range="{ noDisabledRange: false, partialRange: false }"
            :time-config="{ enableTimePicker: false }" :enable-time-picker="false" :format="formatRange"
            :min-date="today" placeholder="Choisir des dates" auto-apply :clearable="true" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1.5">
          Secteur
        </label>
        <div class="relative">
          <select :value="modelValue.sector" @change="updateFilter('sector', $event.target.value)"
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer transition-colors pr-8 appearance-none">
            <option value="">Tous les secteurs ({{ allPlotsCount }})</option>
            <option v-for="sec in availableSectors" :key="sec" :value="sec">
              {{ sec }} ({{ getSectorCount(sec) }})
            </option>
          </select>
          <i class="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"></i>
        </div>
      </div>

      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1.5">
          Disponibilité
        </label>
        <div class="relative">
          <select :value="modelValue.availability" @change="updateFilter('availability', $event.target.value)"
            :disabled="hasActiveDateFilter"
            class="w-full bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer transition-colors pr-8 appearance-none disabled:opacity-60 disabled:cursor-not-allowed">
            <option v-if="hasActiveDateFilter" value="">Disponibles sur ces dates</option>
            <template v-else>
              <option value="">Tous les statuts</option>
              <option value="available">Disponibles seulement</option>
              <option value="reserved">Réservés / Occupés</option>
            </template>
          </select>
          <i class="fa-solid fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none"></i>
        </div>
      </div>

      <div>
        <div class="flex justify-between items-center mb-1.5">
          <label class="text-xs font-medium text-slate-700">
            Prix maximum
          </label>
          <span class="text-xs font-semibold text-fchu-paisible">
            {{ Number(modelValue.maxPrice).toLocaleString('fr-CA') }} $ CAD
          </span>
        </div>
        <input type="range" :min="minRange" :max="maxRange" :step="stepValue" :value="modelValue.maxPrice"
          @input="updateFilter('maxPrice', Number($event.target.value))"
          class="custom-range-slider w-full h-2 rounded-lg cursor-pointer transition-all" :style="{
            background: `linear-gradient(to right, #122D5A 0%, #122D5A ${progressPercent}, #e2e8f0 ${progressPercent}, #e2e8f0 100%)`,
          }" />
        <div class="flex justify-between text-[11px] text-slate-400 mt-1">
          <span>{{ Number(minRange).toLocaleString('fr-CA') }} $</span>
          <span>{{ Number(maxRange).toLocaleString('fr-CA') }} $</span>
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
  resultCount: {
    type: Number,
    default: undefined,
  },
})

const emit = defineEmits(['update:modelValue', 'reset'])

const plotsStore = usePlotsStore()

const today = new Date()
const minRange = 0
const stepValue = 5000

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

const effectivePlots = computed(() => {
  if (props.plots && props.plots.length > 0) {
    return props.plots
  }
  if (plotsStore.plots && plotsStore.plots.length > 0) {
    return plotsStore.plots
  }
  return []
})

const allPlotsCount = computed(() => effectivePlots.value.length)

const maxRange = computed(() => {
  if (!effectivePlots.value || effectivePlots.value.length === 0) return 100000
  const max = Math.max(...effectivePlots.value.map((p) => Number(p.price) || 0), 100000)
  return Math.ceil(max / 10000) * 10000
})

const progressPercent = computed(() => {
  const current = Number(props.modelValue?.maxPrice ?? 100000)
  const min = minRange
  const max = maxRange.value
  if (max <= min) return '100%'
  const percent = Math.min(100, Math.max(0, ((current - min) / (max - min)) * 100))
  return `${percent}%`
})

const availableSectors = computed(() => {
  const sectors = effectivePlots.value.map((p) => p.sector).filter(Boolean)
  return [...new Set(sectors)].sort((a, b) => a.localeCompare(b, 'fr'))
})

function getSectorCount(sectorName) {
  return effectivePlots.value.filter(
    (p) => p.sector && p.sector.toLowerCase() === sectorName.toLowerCase(),
  ).length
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

/* Chrome, Edge, Safari */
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

/* Firefox */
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
  border-radius: 0.75rem;
  font-size: 0.75rem;
  line-height: 1.25rem;
  padding: 0.55rem 0.75rem 0.55rem 2.25rem;
  color: #1e293b;
  font-weight: 500;
  font-family: inherit;
  box-shadow: none;
}

:deep(.dp__input:hover) {
  border-color: #cbd5e1;
}

:deep(.dp__input:focus) {
  border-color: #122D5A;
  outline: none;
}

:deep(.dp__icon) {
  color: #122D5A;
}
</style>
