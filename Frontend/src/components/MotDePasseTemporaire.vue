<script setup>
import { ref } from 'vue'

const props = defineProps({
  motDePasse: { type: String, required: true },
})
const emit = defineEmits(['copie-impossible'])

const copie = ref(false)

async function copier() {
  try {
    await navigator.clipboard.writeText(props.motDePasse)
    copie.value = true
    setTimeout(() => {
      copie.value = false
    }, 2000)
  } catch {
    emit('copie-impossible')
  }
}
</script>

<template>
  <div class="rounded-xl border border-fchu-paisible/20 bg-white p-3.5 space-y-2.5 shadow-2xs">
    <div class="flex items-center justify-between gap-2">
      <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
        <i class="fa-solid fa-circle-check text-emerald-600" aria-hidden="true"></i>
        <span>Mot de passe temporaire généré</span>
      </span>
      <button
        type="button"
        @click="copier"
        class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5"
        :class="
          copie
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
        "
      >
        <i :class="copie ? 'fa-solid fa-check' : 'fa-regular fa-copy'" aria-hidden="true"></i>
        <span>{{ copie ? 'Copié' : 'Copier' }}</span>
      </button>
    </div>

    <div class="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-center">
      <span class="font-mono text-base font-bold tracking-[0.14em] text-fchu-paisible select-all">
        {{ motDePasse }}
      </span>
    </div>

    <p class="text-[11px] text-slate-500 leading-relaxed">
      Transmettez ce code au propriétaire du compte. Par sécurité, il ne sera plus affiché après la fermeture de cette fenêtre.
    </p>
  </div>
</template>
