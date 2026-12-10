<template>
  <div
    class="min-h-screen flex flex-col justify-between bg-slate-50 text-slate-800 selection:bg-fchu-paisible selection:text-white">
    <div>
      <div v-if="accessAlert" class="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div class="p-4 rounded-2xl flex items-center justify-between gap-4 border shadow-lg" :class="accessAlert.type === 'danger'
          ? 'bg-red-950/90 text-red-100 border-red-500/50'
          : 'bg-amber-950/90 text-amber-100 border-amber-500/50'
          ">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0" :class="accessAlert.type === 'danger'
              ? 'bg-red-500/20 text-red-400'
              : 'bg-amber-500/20 text-amber-400'
              ">
              <i :class="accessAlert.type === 'danger' ? 'fa-solid fa-ban' : 'fa-solid fa-lock'"></i>
            </div>
            <div>
              <p class="font-bold text-sm">{{ accessAlert.title }}</p>
              <p class="text-xs opacity-90 mt-0.5">{{ accessAlert.message }}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button v-if="!authStore.isAuthenticated" type="button" @click.stop="authStore.openLogin()"
              class="px-3 py-1.5 bg-fchu-espoir text-fchu-paisible font-semibold text-xs rounded-md cursor-pointer hover:bg-fchu-espoir/90 transition-colors">
              Se connecter
            </button>
            <button @click="accessAlert = null" class="text-xs opacity-75 hover:opacity-100 p-1 cursor-pointer"
              title="Fermer">
              ✕
            </button>
          </div>
        </div>
      </div>

      <main class="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Map
            class="xl:col-span-8"
            :hospitals="hospitals"
            :pins="hospitalPins"
            :active-hospital="selectedHospital"
            :search-query="searchQuery"
            :date-range="filters.dateRange"
            @update:date-range="filters.dateRange = $event"
            @update:search-query="searchQuery = $event"
            @select-hospital="handleHospitalSelect"
            @select-plot="openPlotDetail"
          />
          <Valuation class="xl:col-span-4 xl:sticky xl:top-20" :selected-hospital="selectedHospital" />
        </div>

        <div id="recherche" class="space-y-8 scroll-mt-24">
          <PlotFilters
            v-model="filters"
            :plots="plotsStore.plots"
            :hospitals="hospitals"
            :selected-hospital="selectedHospital"
            :search-query="searchQuery"
            :result-count="filteredPlots.length"
            @update:selected-hospital="selectedHospital = $event"
            @update:search-query="searchQuery = $event"
            @reset="resetFilters"
          />

          <div id="emplacements" class="scroll-mt-24">
            <PlotList :plots="filteredPlots" @open-modal="openPlotDetail" />
          </div>
        </div>
      </main>
    </div>

    <footer class="mt-12 border-t border-white/10 bg-fchu-paisible text-white/80">
      <div class="mx-auto flex max-w-[1440px] flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <div class="flex items-center gap-3.5">
          <div class="py-0.5 pr-1 shrink-0">
            <img
              :src="logoEspoir"
              alt="Fondation du CHU de Québec"
              class="fchu-logo h-9 w-auto"
            />
          </div>
          <div class="border-l border-white/15 pl-3.5">
            <p class="text-sm font-semibold text-white">Fondation du CHU de Québec</p>
            <p class="text-xs text-white/65">Gestion des espaces et commandites</p>
          </div>
        </div>
        <p class="text-xs text-white/60">
          &copy; {{ new Date().getFullYear() }} Fondation du CHU de Québec
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import Map from '../components/Map.vue'
import Valuation from '../components/Valuation.vue'
import PlotList from '../components/PlotList.vue'
import PlotFilters from '../components/PlotFilter.vue'
import logoEspoir from '../assets/brand/FCHUQC_logo-Espoir-144.png'

import { hospitalPins } from '../data/mockData.js'
import { hopitauxPourCarte } from '../utils/hopitauxCarte.js'
import { useAuthStore } from '../stores/auth.js'
import { useHopitauxStore } from '../stores/hopitaux.js'
import { usePlotsStore } from '../stores/plots.js'
import { useReservationStore } from '../stores/reservations.js'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const plotsStore = usePlotsStore()
const reservationStore = useReservationStore()
const hopitauxStore = useHopitauxStore()

const hospitals = computed(() => hopitauxPourCarte(hopitauxStore.hopitaux, Boolean(hopitauxStore.erreur)))

const accessAlert = ref(null)

const defaultFilters = {
  sector: '',
  availability: '',
  maxPrice: null,
  dateRange: null,
  sortBy: '',
}

function parseDateRangeFromQuery(query) {
  if (query.startDate && query.endDate) {
    const s = new Date(query.startDate + 'T00:00:00')
    const e = new Date(query.endDate + 'T00:00:00')
    if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
      return [s, e]
    }
  }
  return null
}

const selectedHospital = ref(route.query.hospital || '')
const searchQuery = ref(route.query.q || '')

const filters = ref({
  sector: route.query.sector || defaultFilters.sector,
  availability: route.query.availability || defaultFilters.availability,
  maxPrice: route.query.maxPrice !== undefined && route.query.maxPrice !== '' ? Number(route.query.maxPrice) : defaultFilters.maxPrice,
  dateRange: parseDateRangeFromQuery(route.query),
  sortBy: route.query.sortBy || defaultFilters.sortBy,
})

// Synchronisation des états vers les query parameters de l'URL
watch(
  [selectedHospital, filters, searchQuery],
  () => {
    const query = { ...route.query }
    if (selectedHospital.value) {
      query.hospital = selectedHospital.value
    } else {
      delete query.hospital
    }
    if (filters.value.sector) {
      query.sector = filters.value.sector
    } else {
      delete query.sector
    }
    if (filters.value.availability) {
      query.availability = filters.value.availability
    } else {
      delete query.availability
    }
    if (filters.value.maxPrice !== null && filters.value.maxPrice !== undefined) {
      query.maxPrice = String(filters.value.maxPrice)
    } else {
      delete query.maxPrice
    }
    if (filters.value.sortBy) {
      query.sortBy = filters.value.sortBy
    } else {
      delete query.sortBy
    }
    if (searchQuery.value && searchQuery.value.trim()) {
      query.q = searchQuery.value.trim()
    } else {
      delete query.q
    }
    if (filters.value.dateRange && filters.value.dateRange[0] && filters.value.dateRange[1]) {
      query.startDate = reservationStore.formatDate(filters.value.dateRange[0])
      query.endDate = reservationStore.formatDate(filters.value.dateRange[1])
    } else {
      delete query.startDate
      delete query.endDate
    }

    const hasChanged =
      (query.hospital || '') !== (route.query.hospital || '') ||
      (query.sector || '') !== (route.query.sector || '') ||
      (query.availability || '') !== (route.query.availability || '') ||
      String(query.maxPrice || '') !== String(route.query.maxPrice || '') ||
      (query.sortBy || '') !== (route.query.sortBy || '') ||
      (query.q || '') !== (route.query.q || '') ||
      (query.startDate || '') !== (route.query.startDate || '') ||
      (query.endDate || '') !== (route.query.endDate || '')

    if (hasChanged) {
      const url = new URL(window.location.href)
      const params = ['hospital', 'sector', 'availability', 'maxPrice', 'sortBy', 'q', 'startDate', 'endDate']
      params.forEach((k) => {
        if (query[k]) {
          url.searchParams.set(k, query[k])
        } else {
          url.searchParams.delete(k)
        }
      })
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
  },
  { deep: true },
)

// Si on change d'établissement et que le secteur sélectionné n'y existe pas, réinitialiser le secteur
watch([selectedHospital, () => plotsStore.plots], () => {
  if (!filters.value.sector || !selectedHospital.value || plotsStore.plots.length === 0) return
  const targetSector = filters.value.sector.trim().toLowerCase()
  const existsInHospital = plotsStore.plots.some(
    (p) => p.hospital === selectedHospital.value && (p.sector || '').trim().toLowerCase() === targetSector,
  )
  if (!existsInHospital) {
    filters.value.sector = ''
  }
})

function checkRouteAlerts() {
  if (route.query.reason === 'admin_forbidden') {
    accessAlert.value = {
      type: 'danger',
      title: 'Accès administrateur requis',
      message:
        'Votre compte actuel ne dispose pas des privilèges administrateur pour accéder à cette vue.',
    }
  } else if (route.query.reason === 'session_expired') {
    accessAlert.value = {
      type: 'warning',
      title: 'Session expirée',
      message: 'Votre session a expiré. Veuillez vous reconnecter pour continuer.',
    }
    authStore.openLogin()
  } else if (route.query.reason === 'login_required' || route.query.authModal === '1') {
    accessAlert.value = {
      type: 'warning',
      title: 'Authentification requise',
      message:
        'Veuillez vous connecter avec un compte administrateur pour accéder au panneau de gestion.',
    }
    authStore.openLogin()
  }
}

function scrollToTarget(isInstant = false) {
  const hash = route.hash
  if (!hash) return

  const cleanId = hash.replace('#', '')
  const el = document.getElementById(cleanId)
  if (el) {
    const headerOffset = 80
    const rect = el.getBoundingClientRect()
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop
    const targetY = rect.top + scrollTop - headerOffset

    window.scrollTo({
      top: Math.max(0, targetY),
      behavior: isInstant ? 'auto' : 'smooth',
    })
  }
}

function oublierHopitalInconnu() {
  if (hopitauxStore.chargement || hopitauxStore.erreur || !selectedHospital.value) return
  if (!hospitals.value.some((h) => h.code === selectedHospital.value)) selectedHospital.value = ''
}

watch([() => hopitauxStore.chargement, selectedHospital], oublierHopitalInconnu)

onMounted(() => {
  checkRouteAlerts()
  plotsStore.getPlots()
  hopitauxStore.fetchHopitaux()
  reservationStore.getAllConfirmedReservations()
  scrollToTarget(true)
})

// Quand l'utilisateur navigue avec l'historique ou un lien externe
watch(
  () => route.query,
  (newQuery) => {
    checkRouteAlerts()
    selectedHospital.value = newQuery.hospital || ''
    filters.value.sector = newQuery.sector || defaultFilters.sector
    filters.value.availability = newQuery.availability || defaultFilters.availability
    filters.value.maxPrice = newQuery.maxPrice !== undefined && newQuery.maxPrice !== '' ? Number(newQuery.maxPrice) : defaultFilters.maxPrice
    filters.value.dateRange = parseDateRangeFromQuery(newQuery)
    filters.value.sortBy = newQuery.sortBy || defaultFilters.sortBy
    searchQuery.value = newQuery.q || ''
  },
)

watch(
  () => route.hash,
  () => {
    scrollToTarget(false)
  },
)

const filteredPlots = computed(() => {
  const hasDateRange =
    Array.isArray(filters.value.dateRange) &&
    Boolean(filters.value.dateRange[0]) &&
    Boolean(filters.value.dateRange[1])

  const startDateStr = hasDateRange ? reservationStore.formatDate(filters.value.dateRange[0]) : ''
  const endDateStr = hasDateRange ? reservationStore.formatDate(filters.value.dateRange[1]) : ''

  const filtered = plotsStore.plots
    .map((plot) => {
      const isInactive = (plot.statut || '').trim().toLowerCase() === 'inactif'
      const isAvailableForSelectedRange = hasDateRange
        ? !isInactive && reservationStore.isEmplacementAvailable(plot.id, startDateStr, endDateStr)
        : plot.available

      return {
        ...plot,
        isInactive,
        isAvailableForSelectedRange,
        hasDateFilterActive: hasDateRange,
      }
    })
    .filter((plot) => {
      // 1. Filtre par Hôpital
      if (selectedHospital.value && plot.hospital !== selectedHospital.value) {
        return false
      }

      // 2. Filtre par Secteur
      if (filters.value.sector) {
        const targetSector = filters.value.sector.trim().toLowerCase()
        const plotSector = (plot.sector || '').trim().toLowerCase()
        if (plotSector !== targetSector) return false
      }

      // 3. Filtre par Disponibilité
      if (hasDateRange) {
        if (!plot.isAvailableForSelectedRange) {
          return false
        }
      } else {
        if (filters.value.availability === 'available' && !plot.available) {
          return false
        }
        if (filters.value.availability === 'reserved' && (plot.available || plot.isInactive)) {
          return false
        }
      }

      // 4. Filtre par Budget maximum (null = tous les prix)
      if (
        filters.value.maxPrice !== null &&
        filters.value.maxPrice !== undefined &&
        Number(plot.price || 0) > Number(filters.value.maxPrice)
      ) {
        return false
      }

      // 5. Recherche textuelle (nom, local, secteur, hôpital, description)
      if (searchQuery.value && searchQuery.value.trim()) {
        const q = searchQuery.value.toLowerCase().trim()
        const matchName = plot.name?.toLowerCase().includes(q)
        const matchSector = plot.sector?.toLowerCase().includes(q)
        const matchHospital = plot.hospital?.toLowerCase().includes(q)
        const matchRoom = (plot.no_local_pavillon || '').toLowerCase().includes(q)
        const matchDesc = plot.description?.toLowerCase().includes(q)
        if (!matchName && !matchSector && !matchHospital && !matchRoom && !matchDesc) return false
      }

      return true
    })

  // 6. Tri
  const sortBy = filters.value.sortBy
  if (sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0))
  }
  if (sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0))
  }
  if (sortBy === 'name-asc') {
    return [...filtered].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr'))
  }
  return filtered
})

function handleHospitalSelect(code) {
  selectedHospital.value = selectedHospital.value === code ? '' : code
}

function resetFilters() {
  filters.value = { ...defaultFilters, dateRange: null }
  searchQuery.value = ''
  selectedHospital.value = ''
}

function openPlotDetail(plotOrId) {
  const id = typeof plotOrId === 'object' ? plotOrId?.id : plotOrId
  if (id) {
    router.push({
      path: `/emplacement/${id}`,
      query: { ...route.query },
    })
  }
}

watch(
  () => authStore.currentUser,
  (user) => {
    if (!user) return
    accessAlert.value = null
    if (user.admin && route.query.reason) router.push('/admin')
  },
)
</script>
