<template>
  <div ref="zone" class="mt-4 flex justify-center">
    <button
      type="button"
      class="cursor-pointer rounded-lg border border-fchu-paisible px-4 py-2 text-sm font-medium text-fchu-paisible hover:bg-fchu-paisible/10"
      @click="$emit('afficher')"
    >
      Afficher plus d’emplacements
    </button>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits(['afficher'])
const zone = ref(null)
let observateur = null

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') return
  observateur = new IntersectionObserver(
    async ([entree]) => {
      if (!entree.isIntersecting) return
      emit('afficher')
      await nextTick()
      if (!observateur || !zone.value) return
      // Ré-observer relance le calcul si la zone reste visible après l'ajout du lot.
      observateur.unobserve(zone.value)
      observateur.observe(zone.value)
    },
    { rootMargin: '300px' },
  )
  observateur.observe(zone.value)
})

onBeforeUnmount(() => {
  observateur?.disconnect()
  observateur = null
})
</script>
