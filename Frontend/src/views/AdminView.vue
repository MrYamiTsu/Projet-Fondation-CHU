<template>
  <div class="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-800 flex flex-col font-sans">
    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0 translate-y-2"
      enter-to-class="opacity-100 translate-y-0" leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0" leave-to-class="opacity-0 translate-y-2">
      <div v-if="toastMessage"
        class="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-xs font-semibold"
        :class="toastType === 'success'
          ? 'bg-fchu-paisible text-white border-fchu-espoir/30'
          : 'bg-red-900 text-red-100 border-red-600/50'
          ">
        <i :class="toastType === 'success'
          ? 'fa-solid fa-circle-check text-fchu-espoir text-sm'
          : 'fa-solid fa-circle-exclamation text-red-300 text-sm'
          "></i>
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>

    <main class="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-14 space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-fchu-paisible">
            Gestion des espaces et des accès
          </h1>
          <p class="text-sm text-slate-500 mt-1">
            Supervisez les emplacements, la disponibilité et les accès utilisateurs.
          </p>
        </div>

        <div class="flex items-center gap-2.5">
          <button @click="router.push({ name: 'ajouter-emplacement' })"
            class="px-4 py-2 bg-fchu-paisible hover:bg-fchu-paisible-dark text-white font-semibold text-xs sm:text-sm rounded-lg transition-colors flex items-center gap-2 cursor-pointer">
            <i class="fa-solid fa-plus text-xs text-fchu-espoir"></i>
            <span>Ajouter un emplacement</span>
          </button>
        </div>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-slate-200">
        <div class="p-4 sm:p-5">
          <p class="text-xs font-medium text-slate-500">Emplacements</p>
          <p class="mt-1 text-2xl font-bold text-fchu-paisible tabular-nums">{{ plotsStore.totalPlots }}</p>
          <p class="mt-1 text-xs text-slate-500">
            Répartis sur {{ hopitauxStore.hopitaux.length }} {{ hopitauxStore.hopitaux.length === 1 ? 'site hospitalier' : 'sites hospitaliers' }}
          </p>
        </div>

        <RouterLink
          :to="{ name: 'admin-reservations', query: { statut: 'pending' } }"
          class="block p-4 sm:p-5 hover:bg-slate-50 transition-colors"
        >
          <p class="text-xs font-medium text-slate-500">Demandes en attente</p>
          <p class="mt-1 text-2xl font-bold tabular-nums" :class="pendingReservationsCount > 0 ? 'text-amber-700' : 'text-slate-900'">
            {{ pendingReservationsCount }}
          </p>
          <p class="mt-1 text-xs font-medium text-fchu-paisible">Voir les demandes &rarr;</p>
        </RouterLink>

        <RouterLink
          :to="{ name: 'admin-reservations', query: { statut: 'confirmed' } }"
          class="block p-4 sm:p-5 hover:bg-slate-50 transition-colors"
        >
          <p class="text-xs font-medium text-slate-500">Réservations confirmées</p>
          <p class="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{{ confirmedReservationsCount }}</p>
          <p class="mt-1 text-xs font-medium text-fchu-paisible">Voir la liste &rarr;</p>
        </RouterLink>

        <div class="p-4 sm:p-5">
          <p class="text-xs font-medium text-slate-500">Valeur toponymique totale</p>
          <p class="mt-1 text-2xl font-bold text-fchu-paisible tabular-nums">
            {{ formatShortPrice(plotsStore.totalValuation) }}
          </p>
          <p class="mt-1 text-xs text-slate-500">Somme des emplacements enregistrés</p>
        </div>
      </div>

      <div class="flex border-b border-slate-200 gap-6 overflow-x-auto">
        <button @click="activeTab = 'plots'" :class="[
          'pb-3 text-sm font-semibold whitespace-nowrap transition-colors border-b-2 -mb-px flex items-center gap-2 cursor-pointer',
          activeTab === 'plots'
            ? 'border-fchu-paisible text-fchu-paisible'
            : 'border-transparent text-slate-500 hover:text-slate-700',
        ]">
          <span>Emplacements ({{ plotsStore.totalPlots }})</span>
        </button>
        <button @click="activeTab = 'users'" :class="[
          'pb-3 text-sm font-semibold whitespace-nowrap transition-colors border-b-2 -mb-px flex items-center gap-2 cursor-pointer',
          activeTab === 'users'
            ? 'border-fchu-paisible text-fchu-paisible'
            : 'border-transparent text-slate-500 hover:text-slate-700',
        ]">
          <span>Utilisateurs ({{ authStore.users.length }})</span>
        </button>
        <button @click="activeTab = 'etages'" :class="[
          'pb-3 text-sm font-semibold whitespace-nowrap transition-colors border-b-2 -mb-px flex items-center gap-2 cursor-pointer',
          activeTab === 'etages'
            ? 'border-fchu-paisible text-fchu-paisible'
            : 'border-transparent text-slate-500 hover:text-slate-700',
        ]">
          <span>Plans d'étages</span>
        </button>
      </div>

      <p v-if="hopitauxStore.chargement" role="status" class="text-xs text-slate-500">Chargement des hôpitaux…</p>
      <div v-else-if="hopitauxStore.erreur" role="alert"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
        <p>Liste des hôpitaux indisponible : {{ hopitauxStore.erreur }}</p>
        <button type="button" class="cursor-pointer font-semibold underline" @click="chargerHopitaux">Réessayer</button>
      </div>

      <div v-if="activeTab === 'plots'" class="space-y-4">
        <div
          class="bg-white border border-slate-200/90 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
          <div class="relative w-full md:w-80">
            <i
              class="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
            <input v-model="searchQuery" type="text" placeholder="Rechercher par nom, secteur..."
              class="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-fchu-paisible transition-colors" />
            <button v-if="searchQuery" @click="searchQuery = ''"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600">
              ✕
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <select v-model="filterHospital"
              class="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium focus:outline-none focus:border-fchu-paisible cursor-pointer">
              <option value="">Tous les hôpitaux</option>
              <option v-for="h in hopitauxStore.hopitaux" :key="h.id" :value="h.acronyme">
                {{ h.nom }} ({{ h.acronyme }})
              </option>
            </select>

            <select v-model="filterStatus"
              class="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium focus:outline-none focus:border-fchu-paisible cursor-pointer">
              <option value="">Tous les statuts</option>
              <option value="available">Disponibles uniquement</option>
              <option value="reserved">Réservés uniquement</option>
              <option value="inactive">Inactifs uniquement</option>
            </select>

            <span class="text-xs font-semibold text-slate-500 ml-2 hidden lg:inline">
              {{ filteredPlots.length }} résultat{{ filteredPlots.length > 1 ? 's' : '' }}
            </span>

            <button @click="resetPlotsData"
              class="ml-auto text-xs text-slate-400 hover:text-slate-600 p-2 transition-colors cursor-pointer"
              title="Restaurer les données initiales de démo">
              <i class="fa-solid fa-rotate text-xs"></i>
            </button>
          </div>
        </div>

        <div class="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead
                class="bg-slate-50/90 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="py-3.5 px-4">Emplacement</th>
                  <th class="py-3.5 px-4">Site hospitalier</th>
                  <th class="py-3.5 px-4">Secteur de soins</th>
                  <th class="py-3.5 px-4">Valeur nominale</th>
                  <th class="py-3.5 px-4 text-center">Statut d'attribution</th>
                  <th class="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="plot in plotsVisibles" :key="plot.id" class="hover:bg-slate-50/70 transition-colors">
                  <td class="py-3.5 px-4">
                    <div class="flex items-center gap-3">
                      <img :src="plot.image" :alt="plot.name"
                        class="w-12 h-10 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0" />
                      <div>
                        <span class="font-bold text-slate-900 block text-sm">{{ plot.name }}</span>
                        <span v-if="plot.actif === false"
                          class="inline-block rounded-md bg-red-700 px-2 py-0.5 text-[11px] font-bold text-white">Inactif</span>
                        <span class="text-[11px] text-slate-400">Ref: #{{ plot.id }}</span>
                      </div>
                    </div>
                  </td>

                  <td class="py-3.5 px-4">
                    <span
                      class="px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                      {{ plot.hospital }}
                    </span>
                  </td>

                  <td class="py-3.5 px-4 text-slate-600 font-medium">
                    {{ plot.sector }}
                  </td>

                  <td class="py-3.5 px-4 font-bold text-slate-900">
                    {{ plot.formattedPrice }}
                  </td>

                  <td class="py-3.5 px-4 text-center">
                    <button @click="toggleAvailability(plot)" :class="[
                      'px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border',
                      plot.available
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200',
                    ]" :title="plot.available ? 'Cliquer pour marquer comme attribué' : 'Cliquer pour libérer'">
                      <span class="w-1.5 h-1.5 rounded-full"
                        :class="plot.available ? 'bg-emerald-500' : 'bg-slate-400'"></span>
                      <span>{{ plot.available ? 'Disponible' : 'Réservé' }}</span>
                    </button>
                  </td>

                  <td class="py-3.5 px-4 text-right">
                    <div class="flex items-center justify-end gap-1.5">
                      <router-link :to="`/emplacement/${plot.id}`"
                        class="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors border border-slate-200"
                        title="Voir la page publique">
                        <i class="fa-solid fa-arrow-up-right-from-square text-xs"></i>
                      </router-link>
                      <button @click="openEditModal(plot)"
                        class="w-8 h-8 rounded-lg bg-slate-50 hover:bg-fchu-paisible-soft text-slate-600 hover:text-fchu-paisible border border-slate-200 hover:border-fchu-paisible/30 flex items-center justify-center transition-colors cursor-pointer"
                        title="Modifier cet emplacement">
                        <i class="fa-solid fa-pen text-xs"></i>
                      </button>
                      <button @click="plotABasculer = plot"
                        class="w-8 h-8 rounded-lg bg-slate-50 hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200 hover:border-red-200 flex items-center justify-center transition-colors cursor-pointer"
                        title="Désactiver cet emplacement" aria-label="Désactiver cet emplacement">
                        <i class="fa-solid fa-ban text-xs"></i>
                      </button>
                    </div>
                  </td>
                </tr>

                <tr v-if="filteredPlots.length === 0">
                  <td colspan="6" class="py-12 text-center text-slate-400">
                    <i class="fa-solid fa-folder-open text-2xl mb-2 text-slate-300 block"></i>
                    Aucun emplacement ne correspond aux critères de recherche.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <AfficherPlus v-if="resteAfficher" class="mb-4" @afficher="afficherPlus" />
        </div>

        <details data-test="emplacements-inactifs" class="bg-white border border-slate-200 rounded-2xl shadow-xs">
          <summary ref="titreEmplacementsInactifs" class="px-4 py-3 text-sm font-bold text-slate-700 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-[#122D5A]">
            Emplacements inactifs ({{ plotsInactifs.length }})
          </summary>
          <p v-if="plotsInactifs.length === 0" class="px-4 pb-4 text-xs text-slate-500">
            Aucun emplacement inactif ne correspond aux critères.
          </p>
          <ul v-else class="divide-y divide-slate-100 border-t border-slate-100">
            <li
              v-for="plot in plotsInactifs"
              :key="plot.id"
              class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900">{{ plot.name }}</p>
                <p class="text-xs text-slate-500">{{ plot.hospital }} — {{ plot.sector }}</p>
              </div>
              <button
                type="button"
                @click="plotABasculer = plot"
                class="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <i class="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
                <span>Réactiver</span>
              </button>
            </li>
          </ul>
        </details>
      </div>

      <div v-if="activeTab === 'users'" class="space-y-4">
        <div class="relative w-full sm:w-72">
          <input v-model="userSearch" type="text" placeholder="Rechercher par nom ou courriel..."
            class="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
        </div>
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">Comptes d'accès autorisés</h2>
            <p class="text-xs text-slate-500">Supervisez les accès administratifs et les gestionnaires de la plateforme.
            </p>
          </div>
          <button @click="openNewUserModal"
            class="px-3.5 py-2 bg-[#122D5A] hover:bg-[#0B1E3F] text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs">
            <i class="fa-solid fa-user-plus text-xs text-fchu-espoir"></i>
            <span>Inviter un utilisateur</span>
          </button>
        </div>

        <div class="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
          <table class="w-full text-left text-xs">
            <thead
              class="bg-slate-50/90 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th class="py-3.5 px-4">Utilisateur</th>
                <th class="py-3.5 px-4">Courriel</th>
                <th class="py-3.5 px-4">Rôle</th>
                <th class="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="user in filteredUsers" :key="user.email" class="hover:bg-slate-50/70 transition-colors">
                <td class="py-3.5 px-4">
                  <div class="flex items-center gap-2.5">
                    <div
                      class="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs border border-slate-200">
                      {{ user.name.charAt(0).toUpperCase() }}
                    </div>
                    <div>
                      <span class="font-bold text-slate-900">{{ user.name }}</span>
                      <span v-if="authStore.currentUser?.email === user.email"
                        class="ml-2 text-[10px] bg-fchu-paisible-soft text-fchu-paisible border border-fchu-paisible/20 px-1.5 py-0.5 rounded font-semibold">
                        Votre session
                      </span>
                      <span v-if="!user.actif"
                        class="ml-2 text-[10px] bg-slate-100 text-slate-600 border border-slate-300 px-1.5 py-0.5 rounded font-semibold">
                        Désactivé
                      </span>
                    </div>
                  </div>
                </td>
                <td class="py-3.5 px-4 text-slate-600 text-xs">{{ user.email }}</td>
                <td class="py-3.5 px-4">
                  <span :class="[
                    'px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5',
                    user.admin
                      ? 'bg-[#122D5A] text-fchu-espoir'
                      : 'bg-slate-100 text-slate-600 border border-slate-200',
                  ]">
                    <i :class="user.admin ? 'fa-solid fa-shield-halved text-[9px]' : 'fa-solid fa-user text-[9px]'"></i>
                    <span>{{ user.admin ? 'Administrateur' : 'Utilisateur' }}</span>
                  </span>
                </td>
                <td class="py-3.5 px-4 text-right">
                  <div class="flex items-center justify-end gap-2">
                    <button
                      @click="toggleAdminRole(user)"
                      :disabled="user.admin && isCurrentUser(user)"
                      :title="user.admin && isCurrentUser(user) ? 'Vous ne pouvez pas rétrograder votre propre compte administrateur' : ''"
                      :class="[
                        'px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors',
                        user.admin && isCurrentUser(user)
                          ? 'bg-slate-50 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer',
                      ]"
                    >
                      {{ user.admin ? 'Rétrograder en utilisateur' : 'Promouvoir Administrateur' }}
                    </button>

                    <button
                      @click="openEditUserModal(user)"
                      :disabled="isCurrentUser(user)"
                      :title="isCurrentUser(user) ? 'Utilisez « Mon profil » pour modifier votre propre compte' : 'Modifier cet utilisateur'"
                      :class="[
                        'w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-colors border',
                        isCurrentUser(user)
                          ? 'bg-slate-50 text-slate-400 border-slate-200 opacity-35 cursor-not-allowed'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 border-slate-200 cursor-pointer',
                      ]"
                    >
                      <i class="fa-solid fa-pen"></i>
                    </button>

                    <button v-if="user.actif" @click="utilisateurABasculer = user" :disabled="authStore.currentUser?.email === user.email"
                      :class="[
                        'w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-colors',
                        authStore.currentUser?.email === user.email
                          ? 'opacity-25 cursor-not-allowed text-slate-400'
                          : 'bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 border border-slate-200 hover:border-red-200 cursor-pointer',
                      ]" title="Désactiver ce compte" aria-label="Désactiver ce compte">
                      <i class="fa-solid fa-trash-can"></i>
                    </button>
                    <button v-else type="button" @click="utilisateurABasculer = user" aria-label="Réactiver ce compte"
                      class="px-2.5 py-1 text-[11px] font-semibold rounded-lg border bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer inline-flex items-center gap-1.5">
                      <i class="fa-solid fa-rotate-left text-[10px]" aria-hidden="true"></i>
                      <span>Réactiver</span>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-if="activeTab === 'etages'" class="space-y-6">
        <div
          class="bg-white border border-slate-200/90 p-4 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg bg-[#122D5A] text-white flex items-center justify-center text-xs font-bold">
              <i class="fa-solid fa-hospital"></i>
            </div>
            <div>
              <h3 class="text-sm font-bold text-slate-900">
                Établissement sélectionné
              </h3>
              <p class="text-xs text-slate-500">
                Gérez et mettez à jour les plans architecturaux de chaque étage
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <button
              v-for="h in hopitauxStore.hopitaux"
              :key="h.id"
              type="button"
              @click="selectAdminHospital(h)"
              :class="[
                'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5',
                selectedAdminHospital?.id === h.id
                  ? 'bg-[#122D5A] text-white border-[#122D5A] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
              ]"
            >
              <span>{{ h.acronyme }}</span>
              <span class="text-[10px] font-medium opacity-80">&bull; {{ h.nom }}</span>
            </button>
          </div>
        </div>

        <div
          v-if="selectedAdminHospital"
          class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div>
            <h3 class="text-sm font-bold text-slate-900">
              Étages — {{ selectedAdminHospital.acronyme }}
            </h3>
            <p class="text-xs text-slate-500">
              {{ adminEtages.length }} étage{{ adminEtages.length > 1 ? 's' : '' }} configuré{{ adminEtages.length > 1 ? 's' : '' }} pour {{ selectedAdminHospital.nom }}
            </p>
          </div>
          <button
            type="button"
            data-test="bouton-ajouter-etage"
            @click="openCreateEtageModal"
            class="px-3.5 py-2 bg-fchu-paisible hover:bg-fchu-paisible-dark text-white font-semibold text-xs rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <i class="fa-solid fa-plus text-[11px] text-fchu-espoir" aria-hidden="true"></i>
            <span>Ajouter un étage</span>
          </button>
        </div>

        <div v-if="adminEtages.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div v-for="etage in adminEtages" :key="etage.id"
            class="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div
              class="relative h-44 bg-slate-100 flex items-center justify-center border-b border-slate-100 p-2 overflow-hidden">
              <img v-if="etage.image_url" :src="etage.image_url" :alt="etage.nom" class="w-full h-full object-contain"
                loading="lazy" />
              <div v-else class="text-center p-4 space-y-1">
                <i class="fa-solid fa-image text-slate-300 text-3xl"></i>
                <p class="text-xs font-semibold text-slate-500">Aucun plan configuré</p>
                <p class="text-[10px] text-slate-400">Grille architecturale affichée</p>
              </div>

              <span
                class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#122D5A]/90 text-white text-[10px] font-black tracking-wider">
                Niveau {{ etage.niveau }}
              </span>

              <span v-if="etage.image_url"
                class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-emerald-600/90 text-white text-[10px] font-bold flex items-center gap-1 shadow-2xs">
                <i class="fa-solid fa-cloud-arrow-up text-[9px]"></i>
                <span>En ligne</span>
              </span>
            </div>

            <div class="p-4 space-y-3 flex-1 flex flex-col justify-between">
              <div>
                <h4 class="text-sm font-bold text-slate-900 leading-snug">
                  {{ etage.nom }}
                </h4>
                <p v-if="etage.description" class="text-xs text-slate-500 mt-1 line-clamp-2">
                  {{ etage.description }}
                </p>
                <div class="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
                  <i class="fa-solid fa-location-dot text-[#122D5A]"></i>
                  <span>{{ etage.pins?.length || 0 }} emplacement(s) positionné(s)</span>
                </div>
              </div>

              <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button type="button" @click="openEtageModal(etage)"
                  class="flex-1 px-3 py-2 bg-[#122D5A] hover:bg-[#0B1E3F] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs">
                  <i class="fa-solid fa-cloud-arrow-up text-xs"></i>
                  <span>{{ etage.image_url ? 'Changer le plan' : 'Téléverser un plan' }}</span>
                </button>
                <button
                  type="button"
                  @click="etageABasculer = etage"
                  aria-label="Désactiver cet étage"
                  title="Désactiver cet étage"
                  class="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 text-slate-400 hover:text-red-600 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                >
                  <i class="fa-solid fa-ban text-xs" aria-hidden="true"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="etagesStore.loading" role="status" class="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <i class="fa-solid fa-spinner fa-spin text-slate-400 text-xl" aria-hidden="true"></i>
          <p class="text-xs text-slate-500 font-medium">Chargement des étages...</p>
        </div>

        <div v-else-if="selectedAdminHospital" data-test="aucun-etage" class="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <i class="fa-solid fa-layer-group text-slate-300 text-2xl" aria-hidden="true"></i>
          <div class="space-y-1">
            <p class="text-sm font-semibold text-slate-700">Aucun étage pour {{ selectedAdminHospital.acronyme }}</p>
            <p class="text-xs text-slate-500">Les étages de cet hôpital n’ont pas encore été créés.</p>
          </div>
          <button
            type="button"
            @click="openCreateEtageModal"
            class="px-4 py-2 bg-fchu-paisible hover:bg-fchu-paisible-dark text-white font-semibold text-xs rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <i class="fa-solid fa-plus text-[11px] text-fchu-espoir" aria-hidden="true"></i>
            <span>Créer le premier étage</span>
          </button>
        </div>

        <div
          v-else-if="!hopitauxStore.chargement && !hopitauxStore.erreur && hopitauxStore.hopitaux.length === 0"
          data-test="aucun-hopital"
          class="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-2"
        >
          <i class="fa-solid fa-hospital text-slate-300 text-2xl" aria-hidden="true"></i>
          <p class="text-sm font-semibold text-slate-700">Aucun hôpital</p>
          <p class="text-xs text-slate-500">Ajoutez un hôpital pour gérer ses plans d’étages.</p>
          <router-link
            :to="{ name: 'admin-hopitaux' }"
            class="inline-block text-xs font-semibold text-fchu-paisible underline hover:text-fchu-paisible-dark"
          >
            Gérer les hôpitaux
          </router-link>
        </div>

        <details
          v-if="selectedAdminHospital"
          data-test="etages-inactifs"
          class="bg-white border border-slate-200 rounded-2xl shadow-xs"
        >
          <summary class="px-4 py-3 text-sm font-bold text-slate-700 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-[#122D5A]">
            Étages inactifs ({{ etagesInactifs.length }})
          </summary>
          <p v-if="etagesInactifs.length === 0" class="px-4 pb-4 text-xs text-slate-500">
            Aucun étage inactif pour cet hôpital.
          </p>
          <ul v-else class="divide-y divide-slate-100 border-t border-slate-100">
            <li
              v-for="etage in etagesInactifs"
              :key="etage.id"
              class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900">{{ etage.nom }} · Niveau {{ etage.niveau }}</p>
                <p class="text-xs text-slate-500">{{ etage.acronyme }} — {{ etage.hopital_nom }}</p>
                <p v-if="formaterAdresse(etage)" class="text-xs text-slate-400">{{ formaterAdresse(etage) }}</p>
              </div>
              <button
                type="button"
                @click="etageABasculer = etage"
                class="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <i class="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
                <span>Réactiver</span>
              </button>
            </li>
          </ul>
        </details>
      </div>
    </main>

    <ConfirmDeleteModal :is-open="plotABasculer !== null" :title="bascule.titre"
      :item-name="plotABasculer?.name || ''" :item-details="plotABasculerDetails" :consequences="bascule.consequences"
      :confirm-word="bascule.mot" :confirm-label="bascule.bouton" reversible
      :on-confirm="basculerPlot" @deleted="apresBascule" @close="plotABasculer = null" />

    <ConfirmDeleteModal
      :is-open="etageABasculer !== null"
      :title="basculeEtage.titre"
      :item-name="etageABasculer?.nom || ''"
      :item-details="etageABasculer ? `${etageABasculer.acronyme || selectedAdminHospital?.acronyme || ''} — Niveau ${etageABasculer.niveau}` : ''"
      :consequences="basculeEtage.consequences"
      :confirm-word="basculeEtage.mot"
      :confirm-label="basculeEtage.bouton"
      reversible
      :on-confirm="basculerEtage"
      @deleted="apresBasculeEtage"
      @close="etageABasculer = null"
    />

    <ConfirmDeleteModal
      :is-open="utilisateurABasculer !== null"
      :title="basculeUtilisateur.titre"
      :item-name="utilisateurABasculer?.name || ''"
      :item-details="utilisateurABasculer?.email || ''"
      :consequences="basculeUtilisateur.consequences"
      :confirm-word="basculeUtilisateur.mot"
      :confirm-label="basculeUtilisateur.bouton"
      reversible
      :on-confirm="basculerUtilisateur"
      @deleted="apresBasculeUtilisateur"
      @close="utilisateurABasculer = null"
    />

    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition duration-150 ease-in"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isCreateEtageModalOpen"
          class="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          @keydown.esc.prevent="closeCreateEtageModal"
          @click.self="closeCreateEtageModal"
        >
          <div class="w-full max-w-md rounded-2xl bg-white shadow-2xl shadow-slate-950/20 border border-slate-200 overflow-hidden">
            <div class="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-fchu-paisible text-fchu-espoir text-sm">
                  <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                </div>
                <div class="min-w-0">
                  <h3 class="text-sm font-bold text-slate-900 truncate">Ajouter un étage</h3>
                  <p v-if="selectedAdminHospital" class="text-xs text-slate-500 truncate">
                    {{ selectedAdminHospital.acronyme }} — {{ selectedAdminHospital.nom }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                @click="closeCreateEtageModal"
                class="text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <i class="fa-solid fa-xmark text-sm" aria-hidden="true"></i>
              </button>
            </div>

            <form @submit.prevent="submitCreateEtage" class="p-6 space-y-4">
              <div>
                <label for="etage-niveau" class="block text-xs font-semibold text-slate-700 mb-1">
                  Niveau
                </label>
                <input
                  id="etage-niveau"
                  v-model.number="createEtageForm.niveau"
                  type="number"
                  step="1"
                  required
                  placeholder="Ex. 0 pour Rez-de-chaussée, -1 pour Sous-sol"
                  class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                />
                <p class="mt-1 text-[11px] text-slate-500">
                  Nombre entier : <code class="font-mono">-1</code> (sous-sol), <code class="font-mono">0</code> (rez-de-chaussée), <code class="font-mono">1</code>, <code class="font-mono">2</code>…
                </p>
              </div>

              <div>
                <label for="etage-nom" class="block text-xs font-semibold text-slate-700 mb-1">
                  Nom de l’étage
                </label>
                <input
                  id="etage-nom"
                  v-model="createEtageForm.nom"
                  type="text"
                  required
                  placeholder="Ex. Rez-de-chaussée, 2e étage — Chirurgie"
                  class="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-fchu-paisible/15 focus:border-fchu-paisible outline-none transition-all"
                />
              </div>

              <p
                v-if="createEtageError"
                role="alert"
                class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {{ createEtageError }}
              </p>

              <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  :disabled="isCreatingEtage"
                  @click="closeCreateEtageModal"
                  class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  :disabled="isCreatingEtage"
                  class="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-fchu-paisible hover:bg-fchu-paisible-dark transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <i v-if="isCreatingEtage" class="fa-solid fa-circle-notch fa-spin text-[11px]" aria-hidden="true"></i>
                  <span>{{ isCreatingEtage ? 'Création…' : 'Créer l’étage' }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <div v-if="isPlotModalOpen"
      class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div class="bg-white border border-slate-200 rounded-2xl w-full p-6 shadow-2xl space-y-4 text-slate-800"
        :class="editingPlotId ? 'max-w-2xl max-h-[90vh] overflow-y-auto' : 'max-w-md'">
        <template v-if="!editingPlotId">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 class="text-base font-bold text-slate-900">
              Ajouter un emplacement
            </h3>
            <button @click="isPlotModalOpen = false"
              class="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1 text-sm">
              ✕
            </button>
          </div>

          <div
            class="py-12 px-6 flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 space-y-3">
            <div
              class="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 shadow-xs">
              <i class="fa-solid fa-shapes text-lg"></i>
            </div>
            <div>
              <p class="text-sm font-bold text-slate-700">Section formulaire (Template)</p>
              <p class="text-xs text-slate-400 mt-0.5">
                Gabarit d'ajout d'emplacement
              </p>
            </div>
            <span
              class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
              Template
            </span>
          </div>

          <div class="flex items-center justify-end pt-2 border-t border-slate-100">
            <button type="button" @click="isPlotModalOpen = false"
              class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer">
              Fermer
            </button>
          </div>
        </template>

        <template v-else>
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 class="text-base font-bold text-slate-900">
                Modifier l'emplacement
              </h3>
              <p class="text-xs text-slate-500">
                Mise à jour des informations de l'espace sélectionné.
              </p>
            </div>
            <button @click="isPlotModalOpen = false"
              class="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1">
              ✕
            </button>
          </div>

          <form @submit.prevent="savePlot" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Nom de l'espace *
                </label>
                <input v-model="plotForm.name" type="text" required placeholder="Ex: Hall Principal & Atrium"
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Site hospitalier *
                </label>
                <select v-model="plotForm.hospital" required
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible">
                  <option v-for="h in hopitauxStore.hopitaux" :key="h.id" :value="h.acronyme">
                    {{ h.acronyme }} ({{ h.nom }})
                  </option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Secteur de soins *
                </label>
                <input v-model="plotForm.sector" type="text" required
                  placeholder="Ex: Pédiatrie, Traumatologie, Urgence"
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
              </div>

              <div>
                <label for="superficie" class="block text-xs font-bold text-slate-700 mb-1">
                  Superficie (m²)
                </label>
                <input id="superficie" v-model="plotForm.superficie" type="number" min="0" step="any"
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
              </div>

              <div>
                <label for="fl_id" class="block text-xs font-bold text-slate-700 mb-1">
                  Facteur de localisation (FL) *
                </label>
                <select id="fl_id" v-model="plotForm.fl_id" required
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible">
                  <option value="" disabled>Choisir un facteur</option>
                  <option v-for="f in emplacementsStore.facteurs.fl" :key="f.id" :value="f.id">
                    {{ libelleFacteur('fl', f) }}
                  </option>
                </select>
              </div>

              <div>
                <label for="ff_id" class="block text-xs font-bold text-slate-700 mb-1">
                  Facteur de fréquentation (FF) *
                </label>
                <select id="ff_id" v-model="plotForm.ff_id" required
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible">
                  <option value="" disabled>Choisir un facteur</option>
                  <option v-for="f in emplacementsStore.facteurs.ff" :key="f.id" :value="f.id">
                    {{ libelleFacteur('ff', f) }}
                  </option>
                </select>
              </div>

              <div>
                <label for="superficie_ajuste" class="block text-xs font-bold text-slate-700 mb-1">
                  Superficie ajustée
                </label>
                <ValeurCalculee id="superficie_ajuste" :valeur="valeursCalculees.superficie_ajuste"
                  :formule="FORMULES.superficie_ajuste" />
              </div>

              <div>
                <label for="poid_relatif" class="block text-xs font-bold text-slate-700 mb-1">
                  Poids relatif
                </label>
                <ValeurCalculee id="poid_relatif" :valeur="valeursCalculees.poid_relatif"
                  :formule="FORMULES.poid_relatif" />
              </div>

              <div>
                <label for="valorisation_totale" class="block text-xs font-bold text-slate-700 mb-1">
                  Valorisation totale ($)
                </label>
                <input id="valorisation_totale" v-model="plotForm.valorisation_totale" type="number" min="0" step="any"
                  aria-describedby="valorisation_totale-aide"
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
                <p id="valorisation_totale-aide" class="mt-1 text-xs text-slate-500">
                  Sert uniquement au calcul. Laisser vide pour garder la valeur actuelle.
                </p>
              </div>

              <div>
                <label for="valeur_toponymique" class="block text-xs font-bold text-slate-700 mb-1">
                  Valeur toponymique
                </label>
                <ValeurCalculee id="valeur_toponymique" :valeur="valeursCalculees.valeur_toponymique"
                  :formule="FORMULES.valeur_toponymique"
                  :vide="`Inchangée : ${formatMontant.format(plotEnEdition?.price ?? 0)}`" />
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Statut
                </label>
                <select v-model="plotForm.available"
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible">
                  <option :value="true">Disponible à l'attribution</option>
                  <option :value="false">Réservé / Attribué</option>
                </select>
              </div>

              <!-- Image -->
              <div class="sm:col-span-2">
                <label for="image_emplacement" class="block text-xs font-bold text-slate-700 mb-1">
                  Image
                </label>
                <div class="flex items-center gap-3">
                  <img v-if="apercuNouvelleImage || plotEnEdition?.image_url"
                    :src="apercuNouvelleImage || plotEnEdition.image_url" :alt="plotForm.name"
                    class="w-16 h-12 object-cover rounded-lg border border-slate-200" />
                  <input id="image_emplacement" type="file" accept="image/jpeg,image/png,image/webp" @change="choisirImage"
                    class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible cursor-pointer file:mr-3 file:border-0 file:bg-transparent file:text-xs file:font-bold file:text-fchu-paisible" />
                </div>
                <p v-if="erreurNouvelleImage" class="mt-1 text-xs text-red-700">{{ erreurNouvelleImage }}</p>
                <button v-else-if="plotEnEdition?.image_url && !nouvelleImage" type="button" @click="supprimerImagePlot"
                  class="mt-1 text-xs font-bold text-red-600 hover:underline cursor-pointer">
                  Supprimer l'image actuelle
                </button>
              </div>

              <div class="sm:col-span-2">
                <label class="block text-xs font-bold text-slate-700 mb-1">
                  Description
                </label>
                <textarea v-model="plotForm.description" rows="3"
                  placeholder="Description du lieu, visibilité offerte, flux de circulation..."
                  class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible"></textarea>
              </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" @click="isPlotModalOpen = false"
                class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer">
                Annuler
              </button>
              <button type="submit"
                class="px-5 py-2 bg-[#122D5A] hover:bg-[#0B1E3F] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer">
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </template>
      </div>
    </div>

    <div v-if="isNewUserModalOpen"
      class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div class="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-slate-800">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 class="text-base font-bold text-slate-900">Inviter un utilisateur</h3>
            <p class="text-xs text-slate-500">Ajoutez un accès à l'équipe de la Fondation.</p>
          </div>
          <button @click="closeNewUserModal" aria-label="Fermer" class="text-slate-400 hover:text-slate-600 cursor-pointer p-1">
            ✕
          </button>
        </div>

        <div v-if="invitationTempPassword" class="space-y-4">
          <MotDePasseTemporaire
            :mot-de-passe="invitationTempPassword"
            @copie-impossible="signalerCopieImpossible"
          />
          <div class="flex items-center justify-end pt-3 border-t border-slate-100">
            <button type="button" @click="closeNewUserModal"
              class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer transition-colors">
              Fermer
            </button>
          </div>
        </div>

        <form v-else @submit.prevent="createNewUser" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="newUserPrenom" class="block text-xs font-bold text-slate-700 mb-1">
                Prénom
              </label>
              <input id="newUserPrenom" v-model="newUserForm.prenom" type="text" required maxlength="100" placeholder="Sophie"
                class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
            </div>
            <div>
              <label for="newUserNom" class="block text-xs font-bold text-slate-700 mb-1">
                Nom
              </label>
              <input id="newUserNom" v-model="newUserForm.nom" type="text" required maxlength="100" placeholder="Martin"
                class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
            </div>
          </div>
          <div>
            <label for="newUserEmail" class="block text-xs font-bold text-slate-700 mb-1">
              Courriel professionnel
            </label>
            <input id="newUserEmail" v-model="newUserForm.email" type="email" required maxlength="255" placeholder="sophie.martin@chudequebec.ca"
              class="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-fchu-paisible" />
          </div>
          <div class="flex items-center gap-2 pt-2">
            <input v-model="newUserForm.admin" id="isAdminCheckbox" type="checkbox"
              class="rounded border-slate-300 text-fchu-paisible focus:ring-fchu-paisible" />
            <label for="isAdminCheckbox" class="text-xs text-slate-700 font-semibold cursor-pointer">
              Accorder les droits d'administrateur
            </label>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" @click="closeNewUserModal"
              class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer transition-colors">
              Annuler
            </button>
            <button type="submit" :disabled="isCreatingUser"
              class="px-5 py-2 bg-[#122D5A] hover:bg-[#0B1E3F] text-white font-bold text-xs rounded-xl cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
              {{ isCreatingUser ? 'Création…' : 'Créer le compte' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <EtageImageModal
      :is-open="isEtageModalOpen"
      :etage="selectedEtageForModal"
      :hospital-name="selectedAdminHospital?.acronyme"
      @close="isEtageModalOpen = false"
      @updated="handleEtageUpdated"
    />

    <ConfirmUserActionModal
      :is-open="Boolean(pendingUserAction)"
      :action="pendingUserAction?.action || 'promote'"
      :user-name="pendingUserAction?.user?.name || ''"
      :user-email="pendingUserAction?.user?.email || ''"
      :role-detail="pendingUserActionRoleDetail"
      :on-confirm="executePendingUserAction"
      @close="pendingUserAction = null"
    />

    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition duration-150 ease-in"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isEditUserModalOpen"
          class="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          @keydown.esc.prevent="closeEditUserModal"
          @click.self="closeEditUserModal"
        >
          <div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl shadow-slate-950/20 border border-slate-200 overflow-hidden">
            <div class="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fchu-paisible text-fchu-espoir text-sm font-bold">
                  {{ (editUserForm.prenom || editUserForm.email || 'U').charAt(0).toUpperCase() }}
                </div>
                <div class="min-w-0">
                  <h3 class="text-sm font-bold text-slate-900 truncate">
                    Modifier le compte utilisateur
                  </h3>
                  <p class="text-xs text-slate-500 truncate">
                    {{ editUserForm.email }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                @click="closeEditUserModal"
                class="text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <i class="fa-solid fa-xmark text-sm" aria-hidden="true"></i>
              </button>
            </div>

            <form @submit.prevent="saveEditUser" class="p-6 space-y-5">
              <div class="space-y-3.5">
                <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Informations du compte
                </p>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Prénom</label>
                    <input
                      v-model="editUserForm.prenom"
                      type="text"
                      required
                      class="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 transition-colors focus:outline-none focus:bg-white focus:border-fchu-paisible focus:ring-2 focus:ring-fchu-paisible/15"
                    />
                  </div>

                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Nom</label>
                    <input
                      v-model="editUserForm.nom"
                      type="text"
                      required
                      class="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 transition-colors focus:outline-none focus:bg-white focus:border-fchu-paisible focus:ring-2 focus:ring-fchu-paisible/15"
                    />
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Adresse courriel</label>
                  <input
                    v-model="editUserForm.email"
                    type="email"
                    required
                    class="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 transition-colors focus:outline-none focus:bg-white focus:border-fchu-paisible focus:ring-2 focus:ring-fchu-paisible/15"
                  />
                </div>
              </div>

              <div class="space-y-3 pt-4 border-t border-slate-100">
                <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Sécurité et accès
                </p>

                <div class="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-start gap-2.5 min-w-0">
                      <div class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-fchu-paisible">
                        <i class="fa-solid fa-key text-xs" aria-hidden="true"></i>
                      </div>
                      <div class="min-w-0">
                        <p class="text-xs font-semibold text-slate-900">
                          Réinitialisation du mot de passe
                        </p>
                        <p class="mt-0.5 text-[11px] text-slate-500 leading-relaxed">
                          Génère un mot de passe temporaire à usage unique. L’utilisateur devra en choisir un nouveau dès sa prochaine connexion.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div v-if="!confirmingPasswordReset && !generatedTempPassword" class="flex items-center justify-between gap-2 pt-1">
                    <span
                      v-if="editingUserId === authStore.currentUser?.id"
                      class="text-[11px] text-slate-500 italic"
                    >
                      Utilisez « Mon profil » pour modifier votre propre mot de passe.
                    </span>
                    <button
                      v-else
                      type="button"
                      @click="confirmingPasswordReset = true"
                      class="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-fchu-paisible-soft text-fchu-paisible border border-fchu-paisible/25 transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                    >
                      <i class="fa-solid fa-rotate text-[11px]" aria-hidden="true"></i>
                      <span>Réinitialiser le mot de passe</span>
                    </button>
                  </div>

                  <div
                    v-if="confirmingPasswordReset && !generatedTempPassword"
                    class="rounded-xl border border-amber-200 bg-amber-50/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <p class="text-[11px] font-medium text-amber-900">
                      L’ancien mot de passe sera immédiatement invalidé. Confirmer ?
                    </p>
                    <div class="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        :disabled="isResettingPassword"
                        @click="confirmingPasswordReset = false"
                        class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-white transition-colors cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        :disabled="isResettingPassword"
                        @click="handleResetUserPassword"
                        class="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-fchu-paisible hover:bg-fchu-paisible-dark transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <i v-if="isResettingPassword" class="fa-solid fa-circle-notch fa-spin text-[10px]" aria-hidden="true"></i>
                        <span>{{ isResettingPassword ? 'Génération…' : 'Confirmer' }}</span>
                      </button>
                    </div>
                  </div>

                  <MotDePasseTemporaire
                    v-if="generatedTempPassword"
                    :mot-de-passe="generatedTempPassword"
                    @copie-impossible="signalerCopieImpossible"
                  />
                </div>
              </div>

              <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  @click="closeEditUserModal"
                  class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  class="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-fchu-paisible hover:bg-fchu-paisible-dark transition-colors cursor-pointer shadow-xs"
                >
                  Enregistrer les modifications
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.js'
import { usePlotsStore } from '../stores/plots.js'
import { useEtagesStore } from '../stores/etages.js'
import { useEmplacementsStore } from '../stores/emplacements.js'
import { useReservationStore } from '../stores/reservations.js'
import { useHopitauxStore } from '../stores/hopitaux.js'
import EtageImageModal from '../components/EtageImageModal.vue'
import ConfirmDeleteModal from '../components/ConfirmDeleteModal.vue'
import ConfirmUserActionModal from '../components/ConfirmUserActionModal.vue'
import MotDePasseTemporaire from '../components/MotDePasseTemporaire.vue'
import ValeurCalculee from '../components/ValeurCalculee.vue'
import AfficherPlus from '../components/AfficherPlus.vue'
import { useAffichageProgressif } from '../composables/useAffichageProgressif'
import {
  useCalculsEmplacement,
  libelleFacteur,
  FORMULES,
  formatMontant,
} from '../composables/useCalculsEmplacement'
import { validerPhoto } from '../utils/validationHopital'
import { formaterAdresse } from '../utils/adresseHopital'

const router = useRouter()
const authStore = useAuthStore()
const plotsStore = usePlotsStore()
const etagesStore = useEtagesStore()
const emplacementsStore = useEmplacementsStore()
const reservationStore = useReservationStore()
const hopitauxStore = useHopitauxStore()

const pendingReservationsCount = computed(
  () => reservationStore.allReservations.filter((r) => r.statut === 'pending').length,
)
const confirmedReservationsCount = computed(
  () => reservationStore.allReservations.filter((r) => r.statut === 'confirmed').length,
)

const premierAcronyme = () => hopitauxStore.hopitaux[0]?.acronyme ?? ''
const selectedAdminHospital = ref(null)
const selectedEtageForModal = ref(null)
const isEtageModalOpen = ref(false)
const isCreateEtageModalOpen = ref(false)
const isCreatingEtage = ref(false)
const createEtageError = ref('')
const etageABasculer = ref(null)
const createEtageForm = reactive({
  niveau: 0,
  nom: '',
})

const adminEtages = computed(() => etagesStore.etages.filter((e) => e.actif !== false))
const etagesInactifs = computed(() => etagesStore.etages.filter((e) => e.actif === false))

async function selectAdminHospital(hopital) {
  selectedAdminHospital.value = hopital ?? null
  await etagesStore.fetchEtagesByHospital(hopital?.id, true)
}

function openCreateEtageModal() {
  if (!selectedAdminHospital.value) return
  const niveaux = etagesStore.etages.map((e) => Number(e.niveau)).filter(Number.isInteger)
  const prochainNiveau = niveaux.length > 0 ? Math.max(...niveaux) + 1 : 0
  createEtageForm.niveau = prochainNiveau
  createEtageForm.nom = ''
  createEtageError.value = ''
  isCreateEtageModalOpen.value = true
}

function closeCreateEtageModal() {
  if (isCreatingEtage.value) return
  isCreateEtageModalOpen.value = false
  createEtageError.value = ''
}

async function submitCreateEtage() {
  if (!selectedAdminHospital.value || isCreatingEtage.value) return
  createEtageError.value = ''
  isCreatingEtage.value = true
  try {
    await etagesStore.createEtage({
      hopital_id: selectedAdminHospital.value.id,
      niveau: Number(createEtageForm.niveau),
      nom: createEtageForm.nom.trim(),
    })
    isCreateEtageModalOpen.value = false
    showToast(`L’étage « ${createEtageForm.nom.trim()} » a été créé.`)
  } catch (err) {
    createEtageError.value = err?.message || "Impossible de créer l'étage."
  } finally {
    isCreatingEtage.value = false
  }
}

const BASCULES_ETAGE = {
  desactiver: {
    titre: 'Désactiver cet étage ?',
    mot: 'DESACTIVER',
    bouton: 'Désactiver',
    succes: 'désactivé',
    consequences: [
      'L’étage disparaît de la carte et des plans publics.',
      'Son plan et ses repères d’emplacements sont conservés.',
    ],
  },
  reactiver: {
    titre: 'Réactiver cet étage ?',
    mot: 'REACTIVER',
    bouton: 'Réactiver',
    succes: 'réactivé',
    consequences: ['L’étage réapparaît sur la carte et dans les plans publics, avec son plan et ses repères.'],
  },
}
const basculeEtage = computed(() => BASCULES_ETAGE[etageABasculer.value?.actif === false ? 'reactiver' : 'desactiver'])

function basculerEtage() {
  return etagesStore.changerActif(etageABasculer.value.id, etageABasculer.value.actif === false)
}

function apresBasculeEtage() {
  showToast(`L’étage « ${etageABasculer.value.nom} » a été ${basculeEtage.value.succes}.`)
}

function openEtageModal(etage) {
  selectedEtageForModal.value = etage
  isEtageModalOpen.value = true
}

function handleEtageUpdated() {
  selectAdminHospital(selectedAdminHospital.value)
}

async function chargerHopitaux() {
  await hopitauxStore.fetchHopitaux(true)
  if (!selectedAdminHospital.value) selectAdminHospital(hopitauxStore.hopitaux[0])
}

onMounted(() => {
  if (!authStore.isAdmin) {
    router.replace({ path: '/', query: { reason: 'admin_forbidden' } })
    return
  }
  plotsStore.getPlots(true)
  chargerHopitaux()
  authStore.fetchUsers()
  reservationStore.fetchAllReservations().catch(() => {})
})

const activeTab = ref('plots')
const searchQuery = ref('')
const filterHospital = ref('')
const filterStatus = ref('')

const toastMessage = ref('')
const toastType = ref('success')

function showToast(msg, type = 'success') {
  toastMessage.value = msg
  toastType.value = type
  setTimeout(() => {
    toastMessage.value = ''
  }, 3500)
}

function formatShortPrice(val) {
  if (val >= 1000000) return `${(val / 1000000).toFixed(2).replace('.', ',')} M$`
  return `${new Intl.NumberFormat('fr-CA').format(val)} $`
}

const plotsRecherches = computed(() => {
  return plotsStore.plots.filter((p) => {
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase().trim()
      const matchName = p.name?.toLowerCase().includes(q)
      const matchSector = p.sector?.toLowerCase().includes(q)
      const matchHospital = p.hospital?.toLowerCase().includes(q)
      if (!matchName && !matchSector && !matchHospital) return false
    }
    return !filterHospital.value || p.hospital === filterHospital.value
  })
})
const plotsInactifs = computed(() => plotsRecherches.value.filter((p) => p.actif === false))
const filteredPlots = computed(() => plotsRecherches.value.filter((p) => {
  if (p.actif === false) return false
  if (filterStatus.value === 'available') return p.available
  if (filterStatus.value === 'reserved') return !p.available
  return true
}))
const { visibles: plotsVisibles, resteAfficher, afficherPlus } = useAffichageProgressif(filteredPlots)

// TOGGLE DISPONIBILITÉ
function toggleAvailability(plot) {
  const newStatus = plotsStore.toggleAvailability(plot.id)
  showToast(
    `Statut mis à jour : "${plot.name}" est désormais ${newStatus ? 'Disponible' : 'Réservé'}.`,
  )
}

// ACTIVATION
const plotABasculer = ref(null)

const BASCULES = {
  desactiver: {
    titre: 'Désactiver cet emplacement ?',
    mot: 'DESACTIVER',
    bouton: 'Désactiver',
    succes: 'désactivé',
    consequences: [
      'L’emplacement disparaît du catalogue public, de la carte et des plans d’étage.',
      'Aucune nouvelle réservation n’est possible.',
      'Les réservations existantes, son image et son repère sont conservés.',
    ],
  },
  reactiver: {
    titre: 'Réactiver cet emplacement ?',
    mot: 'REACTIVER',
    bouton: 'Réactiver',
    succes: 'réactivé',
    consequences: [
      'L’emplacement réapparaît dans le catalogue public, sur la carte et les plans d’étage.',
      'Il peut de nouveau être réservé.',
    ],
  },
}
const bascule = computed(() => BASCULES[plotABasculer.value?.actif === false ? 'reactiver' : 'desactiver'])

const plotABasculerDetails = computed(() => {
  const plot = plotABasculer.value
  if (!plot) return ''
  return [plot.no_local_pavillon && `Local ${plot.no_local_pavillon}`, plot.hospital, plot.sector]
    .filter(Boolean)
    .join(' · ')
})

function basculerPlot() {
  return plotsStore.changerActif(plotABasculer.value.id, plotABasculer.value.actif === false)
}

const titreEmplacementsInactifs = ref(null)

function apresBascule() {
  showToast(`Emplacement « ${plotABasculer.value.name} » ${bascule.value.succes}.`, 'success')
  titreEmplacementsInactifs.value?.focus()
}

// MODAL GESTION EMPLACEMENT
const isPlotModalOpen = ref(false)
const editingPlotId = ref(null)

const defaultPlotForm = {
  name: 'Atrium Philanthropique & Espace Famille (Template)',
  hospital: '',
  sector: 'Traumatologie & Neurologie',
  price: 250000,
  available: true,
  image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=600&auto=format&fit=crop',
  description:
    'Espace stratégique à fort achalandage offrant une reconnaissance durable pour un donateur majeur au sein du CHU de Québec.',
}

const plotForm = reactive({ ...defaultPlotForm, superficie: '', fl_id: '', ff_id: '', valorisation_totale: '' })
const plotEnEdition = ref(null)
const nouvelleImage = ref(null)
const apercuNouvelleImage = ref('')
const erreurNouvelleImage = computed(() => validerPhoto(nouvelleImage.value) || '')

function choisirImage(event) {
  if (apercuNouvelleImage.value) URL.revokeObjectURL(apercuNouvelleImage.value)
  nouvelleImage.value = event.target.files?.[0] ?? null
  apercuNouvelleImage.value = nouvelleImage.value ? URL.createObjectURL(nouvelleImage.value) : ''
}

async function supprimerImagePlot() {
  if (!window.confirm("Supprimer l'image de cet emplacement ? Elle sera aussi supprimée de Cloudinary.")) return
  try {
    plotEnEdition.value = await plotsStore.deletePlotImage(editingPlotId.value)
    showToast("L'image de l'emplacement a été supprimée.")
  } catch (error) {
    showToast(error.message || "Erreur lors de la suppression de l'image.")
  }
}
const { affichage: valeursCalculees, valeurToponymique } = useCalculsEmplacement(
  plotForm,
  () => emplacementsStore.facteurs,
  () => plotEnEdition.value?.superficie_ajuste,
)

function openAddModal() {
  editingPlotId.value = null
  Object.assign(plotForm, defaultPlotForm, { hospital: premierAcronyme() })
  isPlotModalOpen.value = true
}

function saveTemplatePlot() {
  showToast("Modèle d'emplacement validé en mode démonstration (Template).")
  isPlotModalOpen.value = false
}

function openEditModal(plot) {
  if (apercuNouvelleImage.value) URL.revokeObjectURL(apercuNouvelleImage.value)
  nouvelleImage.value = null
  apercuNouvelleImage.value = ''
  editingPlotId.value = plot.id
  plotEnEdition.value = plot
  Object.assign(plotForm, {
    name: plot.name,
    hospital: plot.hospital,
    sector: plot.sector,
    price: plot.price,
    available: plot.available,
    image: plot.image,
    description: plot.description || '',
    superficie: plot.superficie ?? '',
    fl_id: plot.fl_id ?? '',
    ff_id: plot.ff_id ?? '',
    valorisation_totale: '',
  })
  emplacementsStore.fetchFacteurs()
  isPlotModalOpen.value = true
}

async function savePlot() {
  try {
    if (editingPlotId.value) {
      const originalPlot = plotsStore.plots.find(
        (p) => Number(p.id) === Number(editingPlotId.value)
      )
      const payload = {
        ...originalPlot,
        lieu_specifique: plotForm.name,
        type_lieu: plotForm.sector,
        superficie: plotForm.superficie === '' ? null : Number(plotForm.superficie),
        fl_id: Number(plotForm.fl_id),
        ff_id: Number(plotForm.ff_id),
        valeur_toponymique: valeurToponymique.value ?? originalPlot.valeur_toponymique,
        statut: plotForm.available ? 'Disponible' : 'Réservé',
        description: plotForm.description,
      }

      if (erreurNouvelleImage.value) return
      await plotsStore.updatePlot(editingPlotId.value, payload)
      if (nouvelleImage.value) {
        await plotsStore.uploadPlotImage(editingPlotId.value, nouvelleImage.value)
      }
      showToast(`L'emplacement "${plotForm.name}" a été modifié.`)
    } else {
      await plotsStore.addPlot({ ...plotForm })
      showToast(`L'emplacement "${plotForm.name}" a été créé.`)
    }
    editingPlotId.value = null
    isPlotModalOpen.value = false
  } catch (error) {
    showToast(error.message || "Erreur lors de l'enregistrement.")
  }
}
function resetPlotsData() {
  if (confirm('Réinitialiser tous les emplacements aux données par défaut ?')) {
    plotsStore.resetToDefault()
    showToast('Données réinitialisées.')
  }
}

// GESTION UTILISATEURS
const isNewUserModalOpen = ref(false)
const isCreatingUser = ref(false)
const invitationTempPassword = ref('')
const newUserForm = reactive({
  prenom: '',
  nom: '',
  email: '',
  admin: false,
})

function openNewUserModal() {
  Object.assign(newUserForm, { prenom: '', nom: '', email: '', admin: false })
  invitationTempPassword.value = ''
  isNewUserModalOpen.value = true
}

function closeNewUserModal() {
  isNewUserModalOpen.value = false
  invitationTempPassword.value = ''
}

function signalerCopieImpossible() {
  showToast('Impossible de copier automatiquement. Sélectionnez le code manuellement.', 'error')
}

function isCurrentUser(user) {
  return Boolean(
    authStore.currentUser?.email &&
    user?.email &&
    authStore.currentUser.email.toLowerCase() === user.email.toLowerCase()
  )
}

const pendingUserAction = ref(null)

const pendingUserActionRoleDetail = computed(() => {
  const pending = pendingUserAction.value
  if (!pending) return ''
  return pending.action === 'promote' ? 'Utilisateur → Administrateur' : 'Administrateur → Utilisateur'
})

function toggleAdminRole(user) {
  if (user.admin && isCurrentUser(user)) {
    showToast('Vous ne pouvez pas rétrograder votre propre compte administrateur.', 'error')
    return
  }
  pendingUserAction.value = {
    action: user.admin ? 'demote' : 'promote',
    user,
  }
}

const utilisateurABasculer = ref(null)

const BASCULES_UTILISATEUR = {
  desactiver: {
    titre: 'Désactiver ce compte ?',
    mot: 'DESACTIVER',
    bouton: 'Désactiver',
    succes: 'désactivé',
    consequences: [
      'Cet utilisateur ne pourra plus se connecter.',
      'Ses réservations en cours et à venir seront annulées et les plages libérées.',
    ],
  },
  reactiver: {
    titre: 'Réactiver ce compte ?',
    mot: 'REACTIVER',
    bouton: 'Réactiver',
    succes: 'réactivé',
    consequences: [
      'Cet utilisateur pourra de nouveau se connecter.',
      'Ses réservations annulées ne sont pas restaurées.',
    ],
  },
}
const basculeUtilisateur = computed(() => BASCULES_UTILISATEUR[utilisateurABasculer.value?.actif === false ? 'reactiver' : 'desactiver'])

async function basculerUtilisateur() {
  const utilisateur = utilisateurABasculer.value
  const res = await authStore.changerActif(utilisateur.id, !utilisateur.actif)
  if (!res.success) {
    throw new Error(res.message)
  }
}

function apresBasculeUtilisateur() {
  showToast(`Compte de ${utilisateurABasculer.value.name} ${basculeUtilisateur.value.succes}.`)
}

async function executePendingUserAction() {
  const pending = pendingUserAction.value
  if (!pending) return

  const res = await authStore.toggleUserAdmin(pending.user)
  if (!res.success) {
    throw new Error(res.message || 'Impossible de modifier le rôle.')
  }
  showToast(`Rôle de ${pending.user.name} mis à jour.`)
}

async function createNewUser() {
  if (isCreatingUser.value) return
  isCreatingUser.value = true
  try {
    const res = await authStore.addUser({ ...newUserForm })
    if (res.success) {
      invitationTempPassword.value = res.temporaryPassword
      showToast(`Compte de ${newUserForm.prenom} ${newUserForm.nom} créé.`)
    } else {
      showToast(res.message || "Impossible d'inviter cet utilisateur.", 'error')
    }
  } finally {
    isCreatingUser.value = false
  }
}


const isEditUserModalOpen = ref(false)
const editingUserId = ref(null)
const confirmingPasswordReset = ref(false)
const isResettingPassword = ref(false)
const generatedTempPassword = ref('')
const editUserForm = ref({
  nom: '',
  prenom: '',
  email: '',
})

function openEditUserModal(user) {
  if (isCurrentUser(user)) {
    showToast('Utilisez « Mon profil » pour modifier votre propre compte.', 'error')
    return
  }
  editingUserId.value = user.id
  confirmingPasswordReset.value = false
  generatedTempPassword.value = ''
  editUserForm.value = {
    nom: user.nom || '',
    prenom: user.prenom || '',
    email: user.email || '',
  }
  isEditUserModalOpen.value = true
}

function closeEditUserModal() {
  isEditUserModalOpen.value = false
  editingUserId.value = null
  confirmingPasswordReset.value = false
  generatedTempPassword.value = ''
  editUserForm.value = {
    nom: '',
    prenom: '',
    email: '',
  }
}

async function handleResetUserPassword() {
  if (!editingUserId.value || isResettingPassword.value) return
  isResettingPassword.value = true
  try {
    const res = await authStore.resetUserPassword(editingUserId.value)
    if (res.success) {
      confirmingPasswordReset.value = false
      generatedTempPassword.value = res.temporaryPassword
      showToast('Mot de passe temporaire généré.')
    } else {
      showToast(res.message || 'Impossible de réinitialiser le mot de passe.', 'error')
    }
  } finally {
    isResettingPassword.value = false
  }
}

async function saveEditUser() {
  if (!editingUserId.value) return

  const payload = {
    prenom: editUserForm.value.prenom.trim(),
    nom: editUserForm.value.nom.trim(),
    email: editUserForm.value.email.trim(),
  }

  const res = await authStore.updateUser(editingUserId.value, payload)
  if (res.success) {
    showToast('Informations de l’utilisateur mises à jour.')
    closeEditUserModal()
  } else {
    showToast(res.message || 'Impossible de modifier l’utilisateur.', 'error')
  }
}

const userSearch = ref('')

const filteredUsers = computed(() => {
  const query = userSearch.value.trim().toLowerCase()
  if (!query) return authStore.users || []

  return (authStore.users || []).filter((user) => {
    const nameMatch = user.name?.toLowerCase().includes(query)
    const emailMatch = user.email?.toLowerCase().includes(query)
    return nameMatch || emailMatch
  })
})
</script>
