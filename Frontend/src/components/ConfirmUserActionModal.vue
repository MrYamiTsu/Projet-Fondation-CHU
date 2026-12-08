<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-3 scale-[0.98]"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0 translate-y-2 scale-[0.98]"
    >
      <div
        v-if="isOpen"
        class="fixed bottom-5 right-5 z-[1100] w-[calc(100vw-2.5rem)] max-w-sm"
        @keydown.esc.prevent="close"
      >
        <div
          role="alertdialog"
          aria-modal="false"
          :aria-labelledby="titleId"
          :aria-describedby="descriptionId"
          class="bg-white rounded-xl border shadow-xl shadow-slate-900/10 overflow-hidden"
          :class="isDestructive ? 'border-red-200' : 'border-slate-200'"
        >
          <!-- Barre de progression du compte à rebours (20s) -->
          <div class="h-1 bg-slate-100">
            <div
              class="h-full transition-all duration-1000 ease-linear"
              :class="isDestructive ? 'bg-red-600' : 'bg-fchu-paisible'"
              :style="{ width: `${progressPercent}%` }"
            ></div>
          </div>

          <div class="p-4 space-y-3">
            <!-- En-tête compact -->
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <h3
                  :id="titleId"
                  class="text-sm font-bold leading-snug"
                  :class="isDestructive ? 'text-red-700' : 'text-fchu-paisible'"
                >
                  {{ modalTitle }}
                </h3>
                <p class="mt-0.5 text-xs text-slate-500">
                  {{ modalSubtitle }}
                </p>
              </div>
              <button
                type="button"
                :disabled="isSubmitting"
                aria-label="Fermer"
                class="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer leading-none disabled:opacity-50"
                @click="close"
              >
                <i class="fa-solid fa-xmark text-xs" aria-hidden="true"></i>
              </button>
            </div>

            <!-- Résumé discret avec filet vertical -->
            <div
              :id="descriptionId"
              class="border-l-2 pl-3 py-0.5 space-y-0.5"
              :class="isDestructive ? 'border-red-400' : 'border-fchu-paisible'"
            >
              <p class="text-xs font-semibold text-slate-900 truncate">{{ userName }}</p>
              <p v-if="userEmail" class="text-xs text-slate-600 truncate">
                {{ userEmail }}
              </p>
              <p v-if="roleDetail" class="text-[11px] text-slate-500">
                {{ roleDetail }}
              </p>
            </div>

            <p
              v-if="errorMessage"
              role="alert"
              class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {{ errorMessage }}
            </p>

            <!-- Actions + Compte à rebours -->
            <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span class="text-[11px] text-slate-400 tabular-nums">
                Fermeture dans {{ remainingSeconds }} s
              </span>

              <div class="flex items-center gap-2">
                <button
                  ref="cancelRef"
                  type="button"
                  :disabled="isSubmitting"
                  class="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                  @click="close"
                >
                  Retour
                </button>

                <button
                  type="button"
                  :disabled="isSubmitting"
                  class="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                  :class="isDestructive ? 'bg-red-600 hover:bg-red-700' : 'bg-fchu-paisible hover:bg-fchu-paisible-dark'"
                  @click="confirm"
                >
                  <i v-if="isSubmitting" class="fa-solid fa-circle-notch fa-spin text-[10px]" aria-hidden="true"></i>
                  <span>{{ submitLabel }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount, useId } from 'vue'

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  action: {
    type: String,
    default: 'promote',
    validator: (v) => v === 'promote' || v === 'demote' || v === 'delete',
  },
  userName: { type: String, required: true },
  userEmail: { type: String, default: '' },
  roleDetail: { type: String, default: '' },
  timeoutSeconds: { type: Number, default: 20 },
  onConfirm: { type: Function, required: true },
})

const emit = defineEmits(['close', 'confirmed'])

const isSubmitting = ref(false)
const errorMessage = ref('')
const remainingSeconds = ref(props.timeoutSeconds)
const cancelRef = ref(null)
let timerId = null

const uid = useId()
const titleId = `${uid}-title`
const descriptionId = `${uid}-description`

const isDestructive = computed(() => props.action === 'delete' || props.action === 'demote')

const modalTitle = computed(() => {
  if (props.action === 'delete') return 'Supprimer ce compte ?'
  if (props.action === 'demote') return 'Rétrograder en utilisateur ?'
  return 'Promouvoir en administrateur ?'
})

const modalSubtitle = computed(() => {
  if (props.action === 'delete') return 'Cet utilisateur perdra définitivement accès à la plateforme.'
  if (props.action === 'demote') return 'Ce compte perdra ses droits d’administration.'
  return 'Ce compte aura accès à la gestion complète de la plateforme.'
})

const submitLabel = computed(() => {
  if (isSubmitting.value) {
    return props.action === 'delete' ? 'Suppression…' : 'Mise à jour…'
  }
  if (props.action === 'delete') return 'Oui, supprimer'
  if (props.action === 'demote') return 'Oui, rétrograder'
  return 'Oui, promouvoir'
})

const progressPercent = computed(() => {
  if (props.timeoutSeconds <= 0) return 0
  return Math.max(0, Math.min(100, (remainingSeconds.value / props.timeoutSeconds) * 100))
})

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId)
    timerId = null
  }
}

function startTimer() {
  stopTimer()
  remainingSeconds.value = props.timeoutSeconds
  timerId = setInterval(() => {
    if (isSubmitting.value) return
    remainingSeconds.value -= 1
    if (remainingSeconds.value <= 0) {
      stopTimer()
      emit('close')
    }
  }, 1000)
}

watch(
  () => [props.isOpen, props.action, props.userEmail],
  async ([open]) => {
    if (!open) {
      stopTimer()
      return
    }
    errorMessage.value = ''
    isSubmitting.value = false
    startTimer()
    await nextTick()
    cancelRef.value?.focus()
  },
  { immediate: true },
)

onBeforeUnmount(stopTimer)

function close() {
  if (isSubmitting.value) return
  stopTimer()
  emit('close')
}

async function confirm() {
  if (isSubmitting.value) return

  isSubmitting.value = true
  errorMessage.value = ''
  try {
    await props.onConfirm()
    stopTimer()
    emit('confirmed')
    emit('close')
  } catch (err) {
    errorMessage.value = err?.message || 'L’opération a échoué. Veuillez réessayer.'
  } finally {
    isSubmitting.value = false
  }
}
</script>
