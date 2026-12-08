<template>
  <article
    @click="$emit('select', plot)"
    class="w-full bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between cursor-pointer hover:border-fchu-paisible/50 hover:shadow-md active:scale-[0.985] transition-all duration-200 ease-out group"
  >
    <div class="relative aspect-16/10 w-full overflow-hidden bg-slate-100">
      <img
        :src="
          plot?.image ||
          'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=600&auto=format&fit=crop'
        "
        :alt="plot?.name"
        class="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        loading="lazy"
      />
      <span
        v-if="plot?.hospital"
        class="absolute top-2.5 left-2.5 bg-fchu-paisible text-white text-xs font-semibold px-2 py-0.5 rounded"
      >
        {{ plot.hospital }}
      </span>
    </div>

    <div class="p-4 flex-1 flex flex-col justify-between gap-3">
      <div>
        <p class="text-xs font-medium text-slate-500">
          {{ plot?.sector || 'Secteur général' }}
        </p>
        <h4 class="text-sm font-semibold text-slate-900 group-hover:text-fchu-paisible transition-colors line-clamp-2 mt-0.5">
          {{ plot?.name || "Nom de l'espace" }}
        </h4>
      </div>

      <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <span class="text-sm font-bold text-fchu-paisible">
          {{ plot?.formattedPrice || `${plot?.price} $ CAD` }}
        </span>
        <span class="inline-flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-fchu-paisible transition-colors">
          <span>Voir</span>
          <span class="inline-block transition-transform duration-200 group-hover:translate-x-0.5">&rarr;</span>
        </span>
      </div>
    </div>
  </article>
</template>

<script setup>
defineProps({
  plot: { type: Object, default: () => ({}) },
})
defineEmits(['select'])
</script>
