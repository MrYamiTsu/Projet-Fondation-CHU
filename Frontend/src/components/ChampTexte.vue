<script setup>
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  id: { type: String, required: true },
  libelle: { type: String, required: true },
  aide: { type: String, default: '' },
  erreur: { type: String, default: '' },
})

const valeur = defineModel({ type: String, default: '' })

const description = computed(() => {
  if (props.erreur) return `${props.id}-erreur`
  return props.aide ? `${props.id}-aide` : undefined
})
</script>

<template>
  <div>
    <label :for="id" class="mb-1 block text-sm font-medium">{{ libelle }}</label>
    <p v-if="aide" :id="`${id}-aide`" class="mb-1 text-xs text-slate-500">{{ aide }}<slot name="aide" /></p>
    <div class="flex items-center gap-2">
      <input
        :id="id"
        v-model="valeur"
        type="text"
        class="min-w-0 flex-1"
        v-bind="$attrs"
        :aria-invalid="Boolean(erreur)"
        :aria-describedby="description"
      >
      <slot />
    </div>
    <p v-if="erreur" :id="`${id}-erreur`" class="mt-1 text-sm text-red-700">{{ erreur }}</p>
  </div>
</template>

<style scoped>
input {
  width: 100%;
  padding: 0.55rem 0.75rem;
  font-size: 0.875rem;
  color: #1e293b;
  background-color: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

input:focus {
  background-color: #ffffff;
  border-color: var(--color-fchu-paisible);
}

input[aria-invalid='true'] {
  border-color: #b91c1c;
}

input:focus-visible {
  outline: 2px solid var(--color-fchu-paisible);
  outline-offset: 2px;
}
</style>
