<template>
  <section class="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
    <div class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
      <div>
        <h3 class="text-base sm:text-lg font-semibold text-fchu-paisible">Catalogue des emplacements</h3>
        <p class="text-sm text-slate-500 mt-0.5">Sélectionnez un espace pour consulter ses détails et disponibilités.</p>
      </div>
      <span class="text-xs font-medium text-slate-500">
        {{ plots.length }} espace{{ plots.length > 1 ? 's' : '' }}
      </span>
    </div>

    <div v-if="plots.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      <PlotCard
        v-for="plot in visibles"
        :key="plot.id"
        :plot="plot"
        @select="$emit('open-modal', plot)"
      />
    </div>

    <div
      v-else
      class="text-center py-12 text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-200"
    >
      <p class="text-sm">Aucun emplacement ne correspond à vos critères.</p>
    </div>
    <AfficherPlus v-if="resteAfficher" @afficher="afficherPlus" />
  </section>
</template>

<script setup>
import { toRef } from 'vue'
import PlotCard from './PlotCard.vue'
import AfficherPlus from './AfficherPlus.vue'
import { useAffichageProgressif } from '../composables/useAffichageProgressif'

const props = defineProps({ plots: { type: Array, default: () => [] } })
const { visibles, resteAfficher, afficherPlus } = useAffichageProgressif(toRef(props, 'plots'))
defineEmits(['open-modal'])
</script>
