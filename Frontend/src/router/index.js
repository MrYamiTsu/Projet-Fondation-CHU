import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import PlotDetailView from '../views/PlotDetailView.vue'
import AdminView from '../views/AdminView.vue'
import ReservationView from '../views/ReservationView.vue'
import ProfilView from '../views/ProfilView.vue'
import { useAuthStore } from '../stores/auth.js'
import MyReservationsView from '../views/MyReservationsView.vue'
import { SESSION_EXPIRED_QUERY } from '../session.js'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    if (to.path === from.path) {
      if (to.hash && to.hash !== from.hash && document.querySelector(to.hash)) {
        return {
          el: to.hash,
          top: 80,
          behavior: 'smooth',
        }
      }
      return false
    }
    if (to.hash) {
      return new Promise((resolve) => {
        setTimeout(() => {
          if (document.querySelector(to.hash)) {
            resolve({
              el: to.hash,
              top: 80,
              behavior: 'smooth',
            })
          } else {
            resolve({ top: 0 })
          }
        }, 160)
      })
    }
    return { top: 0 }
  },

  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/mes-reservations',
      name: 'my-reservations',
      component: MyReservationsView,
      meta: { requiresAuth: true },
    },
    {
      path: '/emplacement/:id',
      name: 'emplacement-detail',
      component: PlotDetailView,
    },
    {
      path: '/admin',
      name: 'admin',
      component: AdminView,
      meta: { requiresAdmin: true },
    },
    {
      path: '/admin/reservations',
      name: 'admin-reservations',
      component: () => import('../views/AdminReservationsView.vue'),
      meta: { requiresAdmin: true },
    },
  
    {
      path: '/reservation/:id',
      name: 'reservation',
      component: ReservationView,
      meta: { requiresAuth: true },
    },
    {
      path: '/admin/emplacements/ajouter',
      name: 'ajouter-emplacement',
      component: () => import('../views/AddPlotView.vue'),
      meta: { requiresAdmin: true },
    },
    {
      path: '/admin/hopitaux',
      name: 'admin-hopitaux',
      component: () => import('../views/AdminHopitauxView.vue'),
      meta: { requiresAdmin: true },
    },
    {
      path: '/profil',
      name: 'profil',
      component: ProfilView,
      meta: { requiresAuth: true },
    },
    {
      path: '/guide',
      name: 'guide',
      component: () => import('../views/GuideView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
    },
  ],
})

router.beforeEach((to) => {
  const authStore = useAuthStore()

  const isAdminPath = to.path === '/admin' || to.path.startsWith('/admin/')

  const requiresAdmin = isAdminPath || to.matched.some((route) => route.meta.requiresAdmin)

  const requiresAuth = requiresAdmin || to.matched.some((route) => route.meta.requiresAuth)

  if (authStore.hasExpiredSession()) {
    authStore.logout()
    if (requiresAuth) {
      return { path: '/', query: SESSION_EXPIRED_QUERY }
    }
  }

  if (requiresAuth && !authStore.isAuthenticated) {
    return {
      path: '/',
      query: {
        authModal: '1',
        reason: 'login_required',
      },
    }
  }

  if (requiresAdmin && !authStore.isAdmin) {
    return {
      path: '/',
      query: {
        reason: 'admin_forbidden',
      },
    }
  }

  return true
})

export default router
