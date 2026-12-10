<template>
  <div class="min-h-[calc(100vh-4rem)] bg-slate-50">
    <main class="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-14">
      <div class="mb-6">
        <button
          type="button"
          @click="router.push(detailsRoute)"
          class="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-fchu-paisible transition-colors cursor-pointer group"
        >
          <i class="fa-solid fa-arrow-left group-hover:-translate-x-1 transition-transform" aria-hidden="true"></i>
          <span>Retour aux détails</span>
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <aside class="lg:sticky lg:top-24">
        <div class="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div ref="zoneApercu" class="aspect-4/3 bg-gray-50 relative flex items-center justify-center overflow-hidden">
            <img v-if="plot?.image" :src="plot.image" :alt="plot.name || 'Image de l\'emplacement'"
              class="w-full h-full object-cover" />
            <div v-else class="flex flex-col items-center gap-2 text-gray-400">
              <svg class="w-10 h-10" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="m2.25 15.75 5.16-5.16a2.25 2.25 0 0 1 3.18 0l5.16 5.16m-1.5-1.5 1.41-1.41a2.25 2.25 0 0 1 3.18 0l2.91 2.91M3.75 20.25h16.5a1.5 1.5 0 0 0 1.5-1.5V5.25a1.5 1.5 0 0 0-1.5-1.5H3.75a1.5 1.5 0 0 0-1.5 1.5v13.5a1.5 1.5 0 0 0 1.5 1.5Z" />
              </svg>
              <span class="text-sm">Aucune image disponible</span>
            </div>

            <img v-if="previewUrl" :src="previewUrl" draggable="false" tabindex="0"
              alt="Aperçu du logo. Glissez-le ou utilisez les flèches du clavier pour le déplacer."
              class="absolute h-auto object-contain drop-shadow-lg cursor-grab active:cursor-grabbing touch-none select-none focus:outline-2 focus:outline-offset-2 focus:outline-fchu-paisible"
              :style="{
                left: `${logo.x}%`,
                top: `${logo.y}%`,
                width: `${logo.taille}%`,
                transform: 'translate(-50%, -50%)',
              }"
              @pointerdown.prevent="commencerGlisser"
              @pointermove="glisser"
              @pointerup="arreterGlisser"
              @pointercancel="arreterGlisser"
              @keydown="deplacerAuClavier" />
          </div>
          <div v-if="plot" class="p-4">
            <p class="text-sm font-medium text-gray-900">
              {{ plot.name || `Emplacement #${plot.id}` }}
            </p>
          </div>
        </div>
      </aside>

      <form class="w-full bg-white p-5 sm:p-7 rounded-xl border border-slate-200 space-y-5"
        @submit.prevent="onSubmit">
        <div class="space-y-1">
          <h2 class="text-xl font-semibold text-fchu-paisible">Aperçu d'un emplacement</h2>
          <p class="text-sm text-gray-500">Remplis les informations ci-dessous.</p>
        </div>

        <div>
          <label for="nom" class="block mb-2 text-sm font-medium text-gray-900">
            Nom ou phrase à afficher <span class="text-red-500">*</span>
          </label>
          <input type="text" name="nom" id="nom" v-model="form.nom" required placeholder="Ex. : Marie Tremblay"
            class="block w-full px-3.5 py-2.5 text-sm text-gray-900 bg-gray-50 border border-gray-300 rounded-lg placeholder:text-gray-400 transition focus:bg-white focus:outline-none focus:ring-4 focus:ring-fchu-paisible/20 focus:border-fchu-paisible" />
        </div>

        <div>
          <label for="type" class="block mb-2 text-sm font-medium text-gray-900">
            Type de reconnaissance <span class="text-red-500">*</span>
          </label>
          <div class="relative">
            <select id="type" name="type" v-model="form.type" required
              class="block w-full appearance-none px-3.5 py-2.5 pr-10 text-sm text-gray-900 bg-gray-50 border border-gray-300 rounded-lg transition focus:bg-white focus:outline-none focus:ring-4 focus:ring-fchu-paisible/20 focus:border-fchu-paisible invalid:text-gray-400">
              <option value="" disabled selected hidden>-- Choisir --</option>
              <option value="NO" class="text-gray-900">Nomination</option>
              <option value="PC" class="text-gray-900">Partenaire corporatif</option>
            </select>
            <svg class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" fill="none"
              stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="m19 9-7 7-7-7" />
            </svg>
          </div>
        </div>

        <div>
          <label for="file_input" class="block mb-2 text-sm font-medium text-gray-900">
            Téléverser une image
          </label>
          <input id="file_input" name="image" type="file" accept="image/png, image/jpeg, image/webp, image/gif"
            @change="onFileChange"
            class="block w-full text-sm text-gray-900 bg-gray-50 border border-gray-300 rounded-lg cursor-pointer transition focus:outline-none focus:ring-4 focus:ring-fchu-paisible/20 focus:border-fchu-paisible file:mr-4 file:py-2.5 file:px-4 file:border-0 file:border-r file:border-gray-300 file:bg-gray-100 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 file:cursor-pointer" />
          <p class="mt-1.5 text-xs text-gray-500">PNG, JPG, WEBP ou GIF (max. 5 Mo).</p>
          <p v-if="fileError" class="mt-1.5 text-xs text-red-600">{{ fileError }}</p>

          <img v-if="previewUrl" :src="previewUrl" alt="Aperçu de l'image"
            class="mt-3 max-h-40 rounded-lg border border-gray-200 object-contain" />

          <div v-if="previewUrl" class="mt-3 space-y-2">
            <p class="text-xs text-gray-500">
              Glissez le logo sur l'image de l'emplacement pour le placer où vous voulez.
            </p>
            <label for="taille_logo" class="block text-sm font-medium text-gray-900">
              Taille du logo : {{ logo.taille }} %
            </label>
            <input id="taille_logo" v-model.number="logo.taille" type="range" min="10" max="100" step="1"
              class="w-full cursor-pointer accent-fchu-paisible" />
            <button type="button" @click="recentrerLogo"
              class="text-xs font-semibold text-fchu-paisible hover:underline cursor-pointer">
              Recentrer le logo
            </button>
          </div>
        </div>


        <section aria-labelledby="aide-dates" class="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h3 id="aide-dates" class="text-sm font-semibold text-gray-900">Comment choisir votre période</h3>
          <ol class="mt-2 list-decimal space-y-1 pl-5 text-sm text-gray-700">
            <li>Choisissez le jour où commence votre réservation.</li>
            <li>Indiquez combien d’années vous voulez réserver.</li>
            <li>La date de fin et le prix sont calculés automatiquement.</li>
          </ol>
          <p class="mt-2 text-xs text-gray-500">
            Les dates grisées sont déjà réservées. Le prix est la valeur annuelle multipliée par le nombre d’années.
          </p>
        </section>

        <div>
          <label class="block mb-2 text-sm font-medium text-gray-900">
            1. Date de début <span class="text-red-500">*</span>
          </label>

          <VueDatePicker v-model="selectedStart" :disabled-dates="disabledDates" :min-date="firstAvailableDate"
            :start-date="firstAvailableDate" :time-config="{ enableTimePicker: false }" :enable-time-picker="false"
            :format="formatDate" :disabled="formDisabled" placeholder="Choisir la date de début" auto-apply />

          <p v-if="periodsLoaded" class="mt-2 text-sm text-gray-600">
            Première date disponible : {{ firstAvailableDate.toLocaleDateString('fr-CA', { dateStyle: 'long' }) }}
          </p>
        </div>

        <div>
          <label for="annees" class="block mb-2 text-sm font-medium text-gray-900">
            2. Durée en années <span class="text-red-500">*</span>
          </label>
          <input id="annees" v-model.number="annees" type="number" min="1" step="1" required :disabled="formDisabled"
            aria-describedby="aide-annees" class="w-32 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          <p id="aide-annees" class="mt-1.5 text-xs text-gray-500">
            Une année va jusqu’à la veille du même jour l’année suivante.
          </p>
        </div>

        <div v-if="form.start" aria-live="polite"
          class="rounded-lg border border-fchu-paisible/30 bg-white p-4 text-sm text-gray-700">
          <p class="font-semibold text-gray-900">Résumé de votre réservation</p>
          <p class="mt-1">
            Du <strong>{{ dateLongue(form.start) }}</strong> au <strong>{{ dateLongue(form.end) }}</strong>
            ({{ annees }} {{ annees > 1 ? 'ans' : 'an' }})
          </p>
          <p v-if="periodeOccupee" role="alert" class="mt-2 text-red-600">
            Cette période chevauche une réservation existante. Choisissez une autre date ou moins d’années.
          </p>
        </div>

        <div class="rounded-lg bg-fchu-paisible/10 p-4" aria-live="polite">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p class="text-sm font-semibold text-gray-900">Prix à payer</p>
            <p class="text-2xl font-bold text-fchu-paisible">
              {{ prixAPayer !== null ? formatMontant.format(prixAPayer) : 'Prix indisponible' }}
            </p>
          </div>
          <p v-if="prixAPayer !== null" class="mt-1 text-right text-xs text-gray-600">
            {{ plot?.formattedPrice }} par année × {{ annees }} {{ annees > 1 ? 'ans' : 'an' }}
          </p>
        </div>

        <button type="submit" :disabled="formDisabled || !form.start || periodeOccupee"
          class="w-full text-white bg-fchu-paisible hover:bg-fchu-paisible-dark disabled:opacity-50 font-medium rounded-lg text-sm px-5 py-2.5 transition-colors cursor-pointer">
          {{ reservationStore.loading ? 'Enregistrement...' : 'Confirmer réservation' }}
        </button>

        <p v-if="reservationError" class="text-sm text-red-600">
          {{ reservationError }}
        </p>
      </form>
    </div>
    </main>

    <Teleport to="body">
      <div role="status" aria-live="polite" aria-atomic="true"
        class="pointer-events-none fixed inset-x-4 top-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:top-6">
        <p v-if="showConfirmation" class="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-lg">
          Réservation créée avec succès.
        </p>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { reactive, ref, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'
import { usePlotsStore } from '../stores/plots.js'
import { useReservationStore } from '../stores/reservations.js'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { calculerPrixReservation, dateFinPourAnnees } from '../utils/prixReservation'
import { VueDatePicker } from '@vuepic/vue-datepicker'
import '@vuepic/vue-datepicker/dist/main.css'


const authStore = useAuthStore()
const plotsStore = usePlotsStore()
const reservationStore = useReservationStore()

const route = useRoute()
const router = useRouter()
const detailsRoute = computed(() => ({
  path: `/emplacement/${route.params.id}`,
  query: route.query,
}))

const TOAST_DURATION_MS = 2000
const MAX_SIZE = 5 * 1024 * 1024 // 5 Mo
const form = reactive({ nom: '', type: '', image: null, start: '', end: '' })
const fileError = ref('')
const previewUrl = ref('')

// Position du centre du logo et sa largeur, en % de l'image de l'emplacement
const LOGO_PAR_DEFAUT = { x: 50, y: 50, taille: 50 }
const PAS_CLAVIER = 2
const logo = reactive({ ...LOGO_PAR_DEFAUT })
const zoneApercu = ref(null)
let glissement = null

function borner(valeur) {
  return Math.min(100, Math.max(0, valeur))
}

function recentrerLogo() {
  Object.assign(logo, LOGO_PAR_DEFAUT)
}

function commencerGlisser(event) {
  const zone = zoneApercu.value?.getBoundingClientRect()
  if (!zone) return

  glissement = {
    departX: event.clientX,
    departY: event.clientY,
    x: logo.x,
    y: logo.y,
    largeur: zone.width,
    hauteur: zone.height,
  }
  event.currentTarget.setPointerCapture(event.pointerId)
}

function glisser(event) {
  if (!glissement) return

  logo.x = borner(glissement.x + ((event.clientX - glissement.departX) / glissement.largeur) * 100)
  logo.y = borner(glissement.y + ((event.clientY - glissement.departY) / glissement.hauteur) * 100)
}

function arreterGlisser(event) {
  if (!glissement) return
  glissement = null
  event.currentTarget.releasePointerCapture?.(event.pointerId)
}

function deplacerAuClavier(event) {
  const deplacements = {
    ArrowLeft: [-PAS_CLAVIER, 0],
    ArrowRight: [PAS_CLAVIER, 0],
    ArrowUp: [0, -PAS_CLAVIER],
    ArrowDown: [0, PAS_CLAVIER],
  }
  const deplacement = deplacements[event.key]
  if (!deplacement) return

  event.preventDefault()
  logo.x = borner(logo.x + deplacement[0])
  logo.y = borner(logo.y + deplacement[1])
}
const reservationError = ref('')
const confirmedRoute = shallowRef(null)
const showConfirmation = computed(() => confirmedRoute.value === router.currentRoute.value)
const selectedStart = ref(null)
const annees = ref(1)
const periodsLoaded = ref(false)
const formDisabled = computed(() => reservationStore.loading || showConfirmation.value || !periodsLoaded.value)

function onFileChange(e) {
  const file = e.target.files[0]
  fileError.value = ''

  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
  form.image = null

  if (!file) return

  if (!file.type.startsWith('image/')) {
    fileError.value = 'Seules les images sont acceptées.'
    e.target.value = ''
    return
  }
  if (file.size > MAX_SIZE) {
    fileError.value = "L'image dépasse 5 Mo."
    e.target.value = ''
    return
  }

  form.image = file
  previewUrl.value = URL.createObjectURL(file)
  recentrerLogo()
}



const today = ref(new Date())
let midnightTimer

function updateToday() {
  today.value = new Date()
  const tomorrow = new Date(today.value)
  tomorrow.setHours(24, 0, 0, 0)
  midnightTimer = window.setTimeout(updateToday, tomorrow - today.value)
}

const firstAvailableDate = computed(() => {
  const candidate = new Date(today.value)
  candidate.setHours(0, 0, 0, 0)
  const periods = [...reservationStore.reservedPeriods].sort((a, b) => a.start.localeCompare(b.start))
  for (const period of periods) {
    const day = formatDate(candidate)
    if (period.start > day) break
    if (period.end >= day) {
      const [year, month, lastDay] = period.end.split('-').map(Number)
      candidate.setFullYear(year, month - 1, lastDay + 1)
    }
  }
  return candidate
})

const disabledDates = computed(() => {
  return (date) => {
    const currentDate = formatDate(date)

    return reservationStore.reservedPeriods.some((period) => {
      return currentDate >= period.start && currentDate <= period.end
    })
  }
})


// Une date ISO seule est lue en UTC : sans timeZone, elle s'afficherait la veille au Québec.
function dateLongue(iso) {
  return new Date(iso).toLocaleDateString('fr-CA', { dateStyle: 'long', timeZone: 'UTC' })
}

function formatDate(date) {
  if (!date) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

watch([selectedStart, annees], ([debut, nombre]) => {
  const valide = debut && Number.isInteger(nombre) && nombre >= 1
  form.start = valide ? formatDate(debut) : ''
  form.end = valide ? dateFinPourAnnees(form.start, nombre) : ''
})

const periodeOccupee = computed(() =>
  Boolean(form.start) &&
  reservationStore.reservedPeriods.some((period) => period.start <= form.end && period.end >= form.start),
)

async function onSubmit() {
  if (formDisabled.value) return
  reservationError.value = ''

  if (!plot.value) {
    reservationError.value = 'Emplacement introuvable'
    return
  }

  if (!authStore.currentUser) {
    authStore.openLogin()
    return
  }

  if (!form.start || !form.end || form.start < formatDate(new Date()) || form.end < form.start) {
    reservationError.value = 'Veuillez sélectionner une période valide'
    return
  }

  const submittedRoute = router.currentRoute.value
  const emplacementId = plot.value.id
  try {
    const reservation = await reservationStore.addReservation(emplacementId, form.start, form.end)
    console.log('Réservation créée :', reservation)
  } catch (erreur) {
    if (router.currentRoute.value === submittedRoute) reservationError.value = erreur.message
    console.error('Erreur de réservation :', erreur)
    return
  }

  if (router.currentRoute.value !== submittedRoute) return
  confirmedRoute.value = submittedRoute
  selectedStart.value = null

  try {
    await reservationStore.getReservedPeriods(emplacementId)
  } catch (erreur) {
    console.error('Erreur de mise à jour des disponibilités :', erreur)
  }
}

watch(showConfirmation, (visible, _, onCleanup) => {
  if (!visible) return

  const timer = window.setTimeout(() => {
    if (window.history.state?.back) {
      router.back()
    } else {
      router.replace(detailsRoute.value)
    }
  }, TOAST_DURATION_MS)

  onCleanup(() => window.clearTimeout(timer))
})

onBeforeUnmount(() => {
  window.clearTimeout(midnightTimer)
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})

const plot = computed(() => {
  const id = Number(route.params.id)
  if (!id) return null
  if (plotsStore.plot && Number(plotsStore.plot.id) === id) {
    return plotsStore.plot
  }
  return plotsStore.plots.find((p) => Number(p.id) === id) || plotsStore.plot || null
})

async function loadPlot() {
  const id = Number(route.params.id)
  if (!isNaN(id) && id > 0) {
    await plotsStore.getPlotById(id)
  }
}

onMounted(async () => {
  updateToday()
  await loadPlot()
})

watch(
  () => route.params.id,
  async () => {
    await loadPlot()
  },
)

watch(
  () => form.start,
  (start) => {
    if (form.end && start && form.end < start) form.end = ''
  },
)



watch(
  () => plot.value?.id,
  async (emplacementId) => {
    selectedStart.value = null
    periodsLoaded.value = false

    if (!emplacementId) return

    try {
      await reservationStore.getReservedPeriods(emplacementId)
      if (plot.value?.id === emplacementId) periodsLoaded.value = true
    } catch (err) {
      reservationError.value = err.message
      console.error('Erreur des réservations :', err)
    }
  },
  { immediate: true }
)

const prixAPayer = computed(() => {
  if (!Number.isInteger(annees.value) || annees.value < 1) return null
  const debut = form.start || formatDate(firstAvailableDate.value)
  return calculerPrixReservation(plot.value?.valeur_toponymique, debut, dateFinPourAnnees(debut, annees.value))
})
</script>