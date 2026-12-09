<template>
  <section class="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-6 h-full">
    <div class="space-y-5">
      <div>
        <h3 class="text-base sm:text-lg font-bold text-fchu-paisible">
          Notre méthodologie de valorisation
        </h3>
        <p class="text-xs sm:text-sm text-slate-500 mt-1">
          Comment est calculée la valeur toponymique d'un espace hospitalier.
        </p>
      </div>

      <!-- Étapes de la méthodologie (horizontal sur tablette, vertical dans la colonne latérale xl et mobile) -->
      <ol class="flex flex-col md:flex-row xl:flex-col items-stretch md:items-start xl:items-stretch gap-2.5">
        <template v-for="(step, index) in STEPS" :key="step.id">
          <li
            class="flex-1 flex md:flex-col xl:flex-row items-start md:items-center xl:items-start gap-3.5 md:text-center xl:text-left p-3 rounded-lg border border-slate-100 bg-slate-50/60"
          >
            <div
              class="w-10 h-10 shrink-0 rounded-full border flex items-center justify-center bg-white"
              :class="step.iconClass"
              aria-hidden="true"
            >
              <i :class="['fa-solid', step.icon, 'text-sm']"></i>
            </div>

            <div class="min-w-0">
              <h4 class="text-xs font-bold uppercase tracking-wide" :class="step.titleClass">
                {{ step.title }}
              </h4>
              <p class="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {{ step.description }}
              </p>
            </div>
          </li>

          <!-- Connecteur (+ ou → / ↓) -->
          <li
            v-if="index < STEPS.length - 1"
            class="flex items-center justify-center text-slate-400 font-bold text-sm select-none shrink-0 md:self-center xl:self-auto"
            aria-hidden="true"
          >
            <span v-if="index < STEPS.length - 2">+</span>
            <template v-else>
              <span class="md:hidden xl:inline text-fchu-paisible text-xs">
                <i class="fa-solid fa-arrow-down"></i>
              </span>
              <span class="hidden md:inline xl:hidden text-fchu-paisible text-xs">
                <i class="fa-solid fa-arrow-right"></i>
              </span>
            </template>
          </li>
        </template>
      </ol>
    </div>

    <!-- Exemple interactif de valeur finale selon la durée -->
    <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row xl:flex-col 2xl:flex-row sm:items-center xl:items-stretch 2xl:items-center justify-between gap-3">
      <div>
        <p class="text-xs font-semibold text-slate-500">
          Valeur finale de l'espace <span class="font-normal text-slate-400">(exemple)</span>
        </p>
        <Transition
          mode="out-in"
          enter-active-class="transition duration-180 ease-out"
          enter-from-class="opacity-0 translate-y-1"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition duration-100 ease-in"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 -translate-y-1"
        >
          <p :key="selectedDuration" class="text-2xl font-bold text-fchu-paisible mt-0.5 tabular-nums">
            {{ formattedExampleValue }}
          </p>
        </Transition>
      </div>

      <div class="flex flex-col gap-1">
        <label for="valuation-duration" class="text-[11px] font-medium text-slate-500">
          Durée sélectionnée
        </label>
        <div class="relative">
          <select
            id="valuation-duration"
            v-model.number="selectedDuration"
            class="w-full appearance-none rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-1.5 text-xs font-semibold text-slate-800 focus:border-fchu-paisible focus:outline-none cursor-pointer"
          >
            <option v-for="option in DURATION_OPTIONS" :key="option.years" :value="option.years">
              {{ option.label }}
            </option>
          </select>
          <i
            class="fa-solid fa-chevron-down pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400"
            aria-hidden="true"
          ></i>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'

defineProps({
  selectedHospital: {
    type: String,
    default: '',
  },
})

const STEPS = [
  {
    id: 'achalandage',
    title: 'Achalandage réel',
    description: 'Données patients, durée des séjours, accompagnateurs',
    icon: 'fa-users',
    iconClass: 'border-cyan-200 text-cyan-700',
    titleClass: 'text-cyan-800',
  },
  {
    id: 'comparables',
    title: 'Comparables de marché',
    description: 'Coûts publicitaires, références du marché, visibilité comparative',
    icon: 'fa-chart-column',
    iconClass: 'border-fchu-paisible/25 text-fchu-paisible',
    titleClass: 'text-fchu-paisible',
  },
  {
    id: 'financier',
    title: 'Paramètres financiers',
    description: "Taux d'actualisation, durée, rendement attendu",
    icon: 'fa-gear',
    iconClass: 'border-fchu-vitalite/35 text-fchu-vitalite-dark',
    titleClass: 'text-fchu-vitalite-dark',
  },
  {
    id: 'visibilite',
    title: 'Valeur de visibilité',
    description: 'Répartition sur les actifs selon la localisation et la fréquentation',
    icon: 'fa-dollar-sign',
    iconClass: 'border-emerald-200 text-emerald-700',
    titleClass: 'text-emerald-800',
  },
]

const DURATION_OPTIONS = [
  { years: 5, label: '5 ans', amount: 95000 },
  { years: 10, label: '10 ans', amount: 175000 },
  { years: 15, label: '15 ans', amount: 250000 },
  { years: 20, label: '20 ans', amount: 315000 },
]

const selectedDuration = ref(15)

const formattedExampleValue = computed(() => {
  const current = DURATION_OPTIONS.find((o) => o.years === selectedDuration.value) || DURATION_OPTIONS[2]
  return `${new Intl.NumberFormat('fr-CA').format(current.amount)} $`
})
</script>
