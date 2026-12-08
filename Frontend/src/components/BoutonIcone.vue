<script setup>
defineOptions({ inheritAttrs: false })

defineProps({
  icone: { type: String, required: true },
  libelle: { type: String, required: true },
  nomAccessible: { type: String, required: true },
})
</script>

<template>
  <span class="group relative inline-flex">
    <button
      type="button"
      v-bind="$attrs"
      :aria-label="nomAccessible"
      class="flex size-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-fchu-paisible shadow-sm hover:border-slate-300 hover:bg-white"
    >
      <i :class="['fa-solid', icone]" aria-hidden="true"></i>
    </button>
    <span
      aria-hidden="true"
      class="pointer-events-none absolute right-0 top-full mt-1 whitespace-nowrap rounded-md bg-fchu-paisible px-2 py-1 text-xs font-medium text-white opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 motion-safe:transition-opacity"
    >
      {{ libelle }}
    </span>
  </span>
</template>

<style scoped>
button:focus-visible {
  outline: 2px solid var(--color-fchu-paisible);
  outline-offset: 2px;
}
</style>
