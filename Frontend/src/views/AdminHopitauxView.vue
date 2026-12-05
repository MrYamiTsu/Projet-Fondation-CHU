<script setup>
import { onMounted, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { formatMontant } from '../composables/useCalculsEmplacement'
import { validerHopital, LONGUEUR_MAX_ACRONYME, LONGUEUR_MAX_NOM } from '../utils/validationHopital'

const store = useHopitauxStore()
const toast = useToastStore()
const auth = useAuthStore()
const {
  hopitaux,
  chargement,
  erreur,
  hopitalSelectionne,
  emplacements,
  chargementEmplacements,
  erreurEmplacements,
  envoiEnCours,
  erreurAjout,
  reconnexionRequise,
} = storeToRefs(store)

const formulaire = reactive({ acronyme: '', nom: '' })
const erreursChamps = ref({})

const afficher = (valeur) => (valeur == null || valeur === '' ? '—' : valeur)
const afficherMontant = (valeur) => (valeur == null ? '—' : formatMontant.format(valeur))

function revaliderChamp(champ) {
  if (!erreursChamps.value[champ]) return

  const erreursAJour = { ...erreursChamps.value }
  const erreur = validerHopital(formulaire)[champ]
  if (erreur) erreursAJour[champ] = erreur
  else delete erreursAJour[champ]
  erreursChamps.value = erreursAJour
}

async function ajouter() {
  erreursChamps.value = validerHopital(formulaire)
  const premierChampInvalide = Object.keys(erreursChamps.value)[0]
  if (premierChampInvalide) {
    document.getElementById(`hopital-${premierChampInvalide}`)?.focus()
    return
  }

  const hopital = await store.ajouterHopital({ ...formulaire })
  if (!hopital) return

  toast.show(`Hôpital ajouté — ${hopital.nom}`)
  Object.assign(formulaire, { acronyme: '', nom: '' })
}

onMounted(() => {
  store.reinitialiser()
  store.fetchHopitaux()
})
</script>

<template>
  <main class="mx-auto max-w-7xl px-4 py-8 text-slate-900">
    <RouterLink to="/admin" class="text-sm text-teal-800 underline">Retour à l’administration</RouterLink>
    <h1 class="mt-4 text-3xl font-bold">Hôpitaux</h1>
    <p class="mt-2 text-sm text-slate-600">Consultez les hôpitaux, ajoutez-en un et affichez ses emplacements.</p>

    <div class="mt-6 grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
      <div class="space-y-6">
        <section aria-labelledby="titre-liste-hopitaux" class="rounded-xl border border-slate-200 bg-white p-5">
          <h2 id="titre-liste-hopitaux" class="text-lg font-semibold">Liste des hôpitaux</h2>

          <p v-if="chargement" role="status" class="mt-3 text-sm text-slate-600">Chargement des hôpitaux…</p>
          <div v-else-if="erreur" role="alert" class="mt-3 text-sm text-red-700">
            <p>{{ erreur }}</p>
            <button type="button" class="mt-2 underline" @click="store.fetchHopitaux">Réessayer</button>
          </div>
          <p v-else-if="!hopitaux.length" class="mt-3 text-sm text-slate-600">
            Aucun hôpital enregistré. Ajoutez-en un avec le formulaire ci-dessous.
          </p>
          <ul v-else class="mt-3 space-y-2">
            <li v-for="hopital in hopitaux" :key="hopital.id">
              <button
                type="button"
                class="w-full rounded-lg border px-3 py-2 text-left transition-colors hover:bg-teal-50"
                :class="hopitalSelectionne?.id === hopital.id ? 'border-teal-600 bg-teal-50' : 'border-slate-200'"
                :aria-pressed="hopitalSelectionne?.id === hopital.id"
                @click="store.selectionnerHopital(hopital)"
              >
                <span class="block font-semibold">{{ afficher(hopital.acronyme) }}</span>
                <span class="block text-sm text-slate-600">{{ afficher(hopital.nom) }}</span>
              </button>
            </li>
          </ul>
        </section>

        <form
          aria-labelledby="titre-ajout-hopital"
          class="rounded-xl border border-slate-200 bg-white p-5"
          novalidate
          @submit.prevent="ajouter"
        >
          <h2 id="titre-ajout-hopital" class="text-lg font-semibold">Ajouter un hôpital</h2>
          <p class="mt-1 text-xs text-slate-500">Les champs marqués d’un astérisque (*) sont obligatoires.</p>

          <fieldset :disabled="envoiEnCours" class="mt-3 space-y-4">
            <div>
              <label for="hopital-acronyme" class="mb-1 block text-sm font-medium">Acronyme *</label>
              <input
                id="hopital-acronyme"
                v-model="formulaire.acronyme"
                type="text"
                required
                :maxlength="LONGUEUR_MAX_ACRONYME"
                :aria-invalid="Boolean(erreursChamps.acronyme)"
                :aria-describedby="erreursChamps.acronyme ? 'hopital-acronyme-erreur' : undefined"
                @input="revaliderChamp('acronyme')"
              >
              <p v-if="erreursChamps.acronyme" id="hopital-acronyme-erreur" class="mt-1 text-sm text-red-700">
                {{ erreursChamps.acronyme }}
              </p>
            </div>

            <div>
              <label for="hopital-nom" class="mb-1 block text-sm font-medium">Nom *</label>
              <input
                id="hopital-nom"
                v-model="formulaire.nom"
                type="text"
                required
                :maxlength="LONGUEUR_MAX_NOM"
                :aria-invalid="Boolean(erreursChamps.nom)"
                :aria-describedby="erreursChamps.nom ? 'hopital-nom-erreur' : undefined"
                @input="revaliderChamp('nom')"
              >
              <p v-if="erreursChamps.nom" id="hopital-nom-erreur" class="mt-1 text-sm text-red-700">
                {{ erreursChamps.nom }}
              </p>
            </div>
          </fieldset>

          <div v-if="erreurAjout" role="alert" class="mt-3 text-sm text-red-700">
            <p>{{ erreurAjout }}</p>
            <button v-if="reconnexionRequise" type="button" class="mt-2 underline" @click="auth.openLogin()">
              Se reconnecter
            </button>
          </div>

          <button
            type="submit"
            :disabled="envoiEnCours"
            class="mt-4 rounded-lg bg-teal-800 px-5 py-2.5 font-semibold text-white disabled:opacity-50"
          >
            {{ envoiEnCours ? 'Ajout en cours…' : 'Ajouter l’hôpital' }}
          </button>
        </form>
      </div>

      <section
        aria-labelledby="titre-emplacements-hopital"
        :aria-busy="chargementEmplacements"
        class="rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 id="titre-emplacements-hopital" class="text-lg font-semibold">
          {{ hopitalSelectionne ? `Emplacements — ${afficher(hopitalSelectionne.nom)}` : 'Emplacements' }}
        </h2>

        <p v-if="!hopitalSelectionne" class="mt-3 text-sm text-slate-600">
          Choisissez un hôpital dans la liste pour voir ses emplacements.
        </p>
        <p v-else-if="chargementEmplacements" role="status" class="mt-3 text-sm text-slate-600">
          Chargement des emplacements…
        </p>
        <div v-else-if="erreurEmplacements" role="alert" class="mt-3 text-sm text-red-700">
          <p>{{ erreurEmplacements }}</p>
          <button type="button" class="mt-2 underline" @click="store.selectionnerHopital(hopitalSelectionne)">
            Réessayer
          </button>
        </div>
        <p v-else-if="!emplacements.length" class="mt-3 text-sm text-slate-600">
          Aucun emplacement pour cet hôpital.
        </p>
        <div v-else class="mt-3 overflow-x-auto">
          <table class="w-full text-left text-sm">
            <caption class="sr-only">Emplacements de l’hôpital sélectionné</caption>
            <thead class="border-b border-slate-200 text-slate-600">
              <tr>
                <th scope="col" class="py-2 pr-4">Lieu spécifique</th>
                <th scope="col" class="py-2 pr-4">Local ou pavillon</th>
                <th scope="col" class="py-2 pr-4">Catégorie</th>
                <th scope="col" class="py-2 pr-4">Statut</th>
                <th scope="col" class="py-2 text-right">Valeur toponymique</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="emplacement in emplacements" :key="emplacement.id" class="border-b border-slate-100">
                <th scope="row" class="py-2 pr-4 font-medium">
                  <RouterLink
                    :to="{ name: 'emplacement-detail', params: { id: emplacement.id } }"
                    class="text-teal-800 underline"
                  >
                    {{ afficher(emplacement.lieu_specifique) }}
                  </RouterLink>
                </th>
                <td class="py-2 pr-4">{{ afficher(emplacement.no_local_pavillon) }}</td>
                <td class="py-2 pr-4">{{ afficher(emplacement.categorie) }}</td>
                <td class="py-2 pr-4">{{ afficher(emplacement.statut) }}</td>
                <td class="py-2 text-right">{{ afficherMontant(emplacement.valeur_toponymique) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
input {
  width: 100%;
  padding: 0.55rem 0.75rem;
  border: 1px solid #94a3b8;
  border-radius: 0.4rem;
}

input[aria-invalid='true'] {
  border-color: #b91c1c;
}

input:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}
</style>
