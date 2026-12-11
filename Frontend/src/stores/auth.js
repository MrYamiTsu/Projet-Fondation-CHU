import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const rawApi = import.meta.env.VITE_API_URL ?? import.meta.env.API_BASE
const isDev = Boolean(import.meta.env.DEV)
const API_BASE = (rawApi && (!String(rawApi).includes('localhost') || isDev))
  ? String(rawApi).replace(/\/+$/, '')
  : (isDev ? 'http://localhost:3000' : '')
const API_URL = `${API_BASE}/api/auth`

export function getTokenExpiry(jwt) {
  if (typeof jwt !== 'string') return null
  const payload = jwt.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')))
    return Number.isFinite(exp) ? exp * 1000 : null
  } catch {
    return null
  }
}

export function isTokenExpired(jwt, now = Date.now()) {
  const expiry = getTokenExpiry(jwt)
  return expiry !== null && expiry <= now
}

export const useAuthStore = defineStore('auth', () => {
  const savedUser = localStorage.getItem('chu_current_user')
  const currentUser = ref(savedUser ? JSON.parse(savedUser) : null)
  const token = ref(localStorage.getItem('token') || null)
  const isLoading = ref(false)
  const isLoginOpen = ref(false)

  const users = ref(JSON.parse(localStorage.getItem('chu_users') || '[]'))

  const isAuthenticated = computed(() => !!currentUser.value)
  const tokenExpiry = computed(() => getTokenExpiry(token.value))
  const isAdmin = computed(() => currentUser.value?.role === 'admin' || currentUser.value?.admin === true)
  const mustChangePassword = computed(() => Boolean(currentUser.value?.doit_changer_mdp))

  function setSession(user, authToken) {
    currentUser.value = {
      id: user.id,
      name: user.name || `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email,
      prenom: user.prenom,
      nom: user.nom,
      email: user.email,
      role: user.role || 'user',
      admin: user.role === 'admin' || Boolean(user.admin),
      doit_changer_mdp: Boolean(user.doit_changer_mdp),
    }
    localStorage.setItem('chu_current_user', JSON.stringify(currentUser.value))

    if (authToken) {
      token.value = authToken
      localStorage.setItem('token', authToken)
    }
  }

  async function login(email, password) {
    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      const data = await res.json()

      if (!res.ok) {
        return { success: false, message: data.erreur || data.message || 'Identifiants invalides' }
      }

      setSession(data.data.utilisateur, data.data.token)
      return { success: true, user: currentUser.value }
    } catch (error) {
      return { success: false, message: 'Le service est momentanément indisponible. Vérifiez votre connexion Internet et réessayez.' }
    } finally {
      isLoading.value = false
    }
  }

  async function signup({ prenom, nom, email, password, confirmPassword }) {
    if (password !== confirmPassword) {
      return { success: false, message: 'Les mots de passe doivent correspondre.' }
    }

    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prenom: prenom?.trim(),
          nom: nom?.trim(),
          email: email?.trim(),
          password,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        return { success: false, message: data.erreur || data.message || "Erreur lors de l'inscription" }
      }

      return await login(email, password)
    } catch (error) {
      return { success: false, message: 'Le service est momentanément indisponible. Vérifiez votre connexion Internet et réessayez.' }
    } finally {
      isLoading.value = false
    }
  }

  function openLogin() {
    isLoginOpen.value = true
  }

  function closeLogin() {
    isLoginOpen.value = false
  }

  function logout() {
    currentUser.value = null
    token.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('chu_current_user')
  }

  function hasExpiredSession(now = Date.now()) {
    if (!currentUser.value) return false
    return !token.value || isTokenExpired(token.value, now)
  }

  async function requeteAdmin(chemin, { method, body }, messageEchec) {
    if (!token.value) {
      return { success: false, message: 'Token manquant' }
    }

    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/users${chemin}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token.value}`,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })

      const data = await res.json()

      if (!res.ok) {
        return { success: false, message: data.erreur || data.message || messageEchec }
      }

      return { success: true, data: data.data }
    } catch (error) {
      return { success: false, message: 'Impossible de contacter le serveur backend.' }
    } finally {
      isLoading.value = false
    }
  }

  async function modifierPuisRafraichir(chemin, options, messageEchec) {
    const res = await requeteAdmin(chemin, options, messageEchec)
    if (res.success) {
      await fetchUsers()
    }
    return res
  }

  function toggleUserAdmin(user) {
    return modifierPuisRafraichir(
      `/${user.id}/role`,
      { method: 'PATCH', body: { role: user.admin ? 'user' : 'admin' } },
      'Impossible de modifier le rôle.',
    )
  }

  function changerActif(userId, actif) {
    return modifierPuisRafraichir(
      `/${userId}/actif`,
      { method: 'PATCH', body: { actif } },
      actif ? 'Impossible de réactiver ce compte.' : 'Impossible de désactiver ce compte.',
    )
  }

  async function addUser({ prenom, nom, email, admin = false }) {
    const res = await modifierPuisRafraichir(
      '',
      {
        method: 'POST',
        body: { prenom: prenom?.trim(), nom: nom?.trim(), email: email?.trim(), role: admin ? 'admin' : 'user' },
      },
      "Impossible d'inviter cet utilisateur.",
    )
    return res.success ? { success: true, temporaryPassword: res.data?.motDePasseTemporaire || '' } : res
  }

  async function fetchUsers() {
    if (!token.value) {
      users.value = []
      return { success: false, message: 'Token manquant' }
    }

    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/users`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token.value}`,
        },
      })

      const data = await res.json()

      if (!res.ok) {
        return {
          success: false,
          message: data.erreur || data.message || 'Impossible de récupérer les utilisateurs',
        }
      }

      const rawList = data.data?.users || data.users || []
      users.value = rawList.map((u) => ({
        id: u.id,
        prenom: u.prenom,
        nom: u.nom,
        name: u.name || `${u.prenom || ''} ${u.nom || ''}`.trim() || u.email,
        email: u.email,
        role: u.role || 'user',
        admin: u.role === 'admin' || Boolean(u.admin),
        actif: u.actif !== false,
      }))

      localStorage.setItem('chu_users', JSON.stringify(users.value))

      if (currentUser.value?.email) {
        const moi = users.value.find(
          (u) => u.email?.toLowerCase() === currentUser.value.email.toLowerCase(),
        )
        if (moi && (moi.prenom || moi.nom)) {
          currentUser.value = {
            ...currentUser.value,
            prenom: moi.prenom,
            nom: moi.nom,
            name: `${moi.prenom || ''} ${moi.nom || ''}`.trim() || currentUser.value.name,
          }
          localStorage.setItem('chu_current_user', JSON.stringify(currentUser.value))
        }
      }

      return { success: true, users: users.value }
    } catch (error) {
      return { success: false, message: 'Le service est momentanément indisponible. Vérifiez votre connexion Internet et réessayez.' }
    } finally {
      isLoading.value = false
    }
  }

  async function updateUser(userId, payload) {
    if (!token.value) {
      return { success: false, message: 'Token manquant' }
    }

    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token.value}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok) {
        return {
          success: false,
          message: data.erreur || data.message || 'Impossible de modifier l’utilisateur',
        }
      }

      const updated = data.data?.utilisateur || data.data?.user || data.user || {}
      const normalized = {
        id: updated.id ?? userId,
        prenom: updated.prenom ?? payload.prenom,
        nom: updated.nom ?? payload.nom,
        name:
          updated.name ||
          `${updated.prenom ?? payload.prenom ?? ''} ${updated.nom ?? payload.nom ?? ''}`.trim() ||
          updated.email ||
          payload.email,
        email: updated.email ?? payload.email,
        role: updated.role || 'user',
        admin: updated.role === 'admin' || Boolean(updated.admin),
      }

      users.value = users.value.map((u) => (u.id === userId ? { ...u, ...normalized } : u))
      localStorage.setItem('chu_users', JSON.stringify(users.value))

      if (currentUser.value?.id === userId) {
        currentUser.value = { ...currentUser.value, ...normalized }
        localStorage.setItem('chu_current_user', JSON.stringify(currentUser.value))
      }

      return { success: true, user: normalized }
    } catch (error) {
      return { success: false, message: 'Impossible de contacter le serveur backend.' }
    } finally {
      isLoading.value = false
    }
  }
  async function resetUserPassword(userId) {
    if (!token.value) {
      return { success: false, message: 'Token manquant' }
    }

    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/users/${userId}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token.value}`,
        },
      })

      const data = await res.json()

      if (!res.ok) {
        return {
          success: false,
          message: data.erreur || data.message || 'Impossible de réinitialiser le mot de passe.',
        }
      }

      const temporaryPassword = data.data?.motDePasseTemporaire || ''
      const updated = data.data?.utilisateur
      if (updated) {
        users.value = users.value.map((u) =>
          u.id === userId ? { ...u, doit_changer_mdp: Boolean(updated.doit_changer_mdp) } : u,
        )
        localStorage.setItem('chu_users', JSON.stringify(users.value))
      }

      return { success: true, temporaryPassword, user: updated }
    } catch (error) {
      return { success: false, message: 'Impossible de contacter le serveur backend.' }
    } finally {
      isLoading.value = false
    }
  }

  async function changePassword({ currentPassword, newPassword, confirmPassword }) {
    if (!token.value) {
      return { success: false, message: 'Session invalide. Veuillez vous reconnecter.' }
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return { success: false, message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' }
    }

    if (newPassword !== confirmPassword) {
      return { success: false, message: 'Les mots de passe ne correspondent pas.' }
    }

    isLoading.value = true
    try {
      const res = await fetch(`${API_URL}/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token.value}`,
        },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      })

      const data = await res.json()

      if (!res.ok) {
        return {
          success: false,
          message: data.erreur || data.message || 'Impossible de modifier le mot de passe.',
        }
      }

      if (currentUser.value) {
        currentUser.value = { ...currentUser.value, doit_changer_mdp: false }
        localStorage.setItem('chu_current_user', JSON.stringify(currentUser.value))
      }
      if (data.data?.token) {
        token.value = data.data.token
        localStorage.setItem('token', data.data.token)
      }

      return { success: true }
    } catch (error) {
      return { success: false, message: 'Impossible de contacter le serveur backend.' }
    } finally {
      isLoading.value = false
    }
  }

  async function completeForcedPasswordChange(newPassword, confirmPassword) {
    return changePassword({ newPassword, confirmPassword })
  }

  return {
    currentUser,
    token,
    tokenExpiry,
    users,
    isLoading,
    isLoginOpen,
    isAuthenticated,
    isAdmin,
    mustChangePassword,
    login,
    signup,
    logout,
    openLogin,
    closeLogin,
    hasExpiredSession,
    toggleUserAdmin,
    changerActif,
    addUser,
    fetchUsers,
    updateUser,
    resetUserPassword,
    changePassword,
    completeForcedPasswordChange,
  }
})
