<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useHopitauxStore } from '../stores/hopitaux'
import FormulaireHopital from './FormulaireHopital.vue'

defineProps({
  hopital: { type: Object, default: null },
})
const emit = defineEmits(['fermer'])

const store = useHopitauxStore()
const panneau = ref(null)
const declencheur = document.activeElement

const SELECTEUR_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])'

onMounted(async () => {
  await nextTick()
  panneau.value?.querySelector('input')?.focus()
})

onBeforeUnmount(() => declencheur?.focus?.())

function fermer() {
  if (!store.envoiEnCours) emit('fermer')
}

function pieger(event) {
  const focusables = [...panneau.value.querySelectorAll(SELECTEUR_FOCUSABLE)]
  const premier = focusables[0]
  const dernier = focusables.at(-1)
  if (event.shiftKey && document.activeElement === premier) {
    event.preventDefault()
    dernier.focus()
  } else if (!event.shiftKey && document.activeElement === dernier) {
    event.preventDefault()
    premier.focus()
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      @keydown.esc.prevent="fermer"
      @keydown.tab="pieger"
    >
      <div
        ref="panneau"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-formulaire-hopital"
        class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div class="h-1 bg-fchu-espoir" aria-hidden="true"></div>
        <FormulaireHopital :hopital="hopital" @enregistre="emit('fermer')" @annuler="fermer" />
      </div>
    </div>
  </Teleport>
</template>
