<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useEmplacementsStore } from '../stores/emplacements'
import { usePlotsStore } from '../stores/plots'
import { validerPhoto } from '../utils/validationHopital'
import { useToastStore } from '../stores/toast'
import ValeurCalculee from '../components/ValeurCalculee.vue'
import { useCalculsEmplacement, libelleFacteur, FORMULES } from '../composables/useCalculsEmplacement'

const sections = [
  {
    titre: 'Localisation',
    champs: [
      { cle: 'composante_id', libelle: 'Hôpital', type: 'hopital', requis: true },
      { cle: 'no_local_pavillon', libelle: 'Numéro de local ou de pavillon' },
      { cle: 'lieu_specifique', libelle: 'Lieu spécifique', requis: true },
      { cle: 'type_lieu', libelle: 'Type de lieu' },
      { cle: 'categorie', libelle: 'Catégorie' },
      { cle: 'statut', libelle: 'Statut' },
      { cle: 'description', libelle: 'Description', type: 'textarea' },
      { cle: 'image', libelle: 'Image', type: 'image', horsBd: true, facultatif: true },
    ],
  },
  {
    titre: 'Superficie et évaluation',
    champs: [
      { cle: 'superficie', libelle: 'Superficie (m²)', type: 'number' },
      { cle: 'fl_id', libelle: 'Facteur de localisation (FL)', type: 'fl', requis: true },
      { cle: 'ff_id', libelle: 'Facteur de fréquentation (FF)', type: 'ff', requis: true },
      { cle: 'superficie_ajuste', libelle: 'Superficie ajustée', type: 'calcule' },
      { cle: 'poid_relatif', libelle: 'Poids relatif', type: 'calcule' },
      { cle: 'valorisation_totale', libelle: 'Valorisation totale ($)', type: 'number', horsBd: true, aide: 'Sert uniquement au calcul, n’est pas enregistrée.' },
      { cle: 'valeur_toponymique', libelle: 'Valeur toponymique', type: 'calcule' },
      { cle: 'valeur_toponymique_ancien', libelle: 'Ancienne valeur toponymique', type: 'number', facultatif: true },
      { cle: 'commentaire', libelle: 'Commentaire', type: 'textarea' },
    ],
  },
]

const champs = sections.flatMap(section => section.champs).filter(champ => champ.type !== 'calcule')
const champsHorsBd = new Set(champs.filter(champ => champ.horsBd).map(champ => champ.cle))
const emptyValues = () => Object.fromEntries(champs.map(({ cle }) => [cle, '']))

const router = useRouter()
const toast = useToastStore()
const store = useEmplacementsStore()
const { hopitaux, facteurs, envoiEnCours, erreur } = storeToRefs(store)
const formulaire = reactive(emptyValues())
const plotsStore = usePlotsStore()
const image = ref(null)
const erreurImage = computed(() => validerPhoto(image.value) || '')
const televersementEnCours = ref(false)

function choisirImage(event) {
  image.value = event.target.files?.[0] ?? null
}

const { valeurToponymique, affichage } = useCalculsEmplacement(formulaire, facteurs)

function goBack() {
  if (window.history.state?.back) router.back()
  else router.push('/admin')
}

async function submit() {
  if (erreurImage.value) return

  const donnees = Object.fromEntries(
    Object.entries(formulaire)
      .filter(([cle]) => !champsHorsBd.has(cle))
      .map(([cle, valeur]) => [cle, valeur === '' ? null : valeur]),
  )
  donnees.valeur_toponymique = valeurToponymique.value

  const reussi = await store.addPlot(donnees)
  if (!reussi) return

  if (image.value && store.nouvelId) {
    televersementEnCours.value = true
    try {
      await plotsStore.uploadPlotImage(store.nouvelId, image.value)
    } catch (cause) {
      // l'emplacement est créé : on prévient seulement que l'image a échoué
      toast.show(`${store.succes}, mais l'image n'a pas été enregistrée : ${cause.message}`)
      goBack()
      return
    } finally {
      televersementEnCours.value = false
    }
  }

  toast.show(store.succes)
  goBack()
}

onMounted(() => {
  store.fetchHospitals()
  store.fetchFacteurs()
})

onUnmounted(store.clearMessages)
</script>

<template>
  <div class="min-h-[calc(100vh-4rem)] bg-slate-50">
    <main class="mx-auto max-w-[1440px] px-4 py-8 pb-14 sm:px-6 lg:px-8 text-slate-900">
      <RouterLink
        to="/admin"
        class="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-fchu-paisible transition-colors group"
      >
        <i class="fa-solid fa-arrow-left group-hover:-translate-x-1 transition-transform" aria-hidden="true"></i>
        <span>Retour à l’administration</span>
      </RouterLink>
      <h1 class="mt-4 text-2xl sm:text-3xl font-bold text-fchu-paisible">Ajouter un emplacement</h1>
      <p class="mt-1.5 text-sm text-slate-600">Les champs marqués d’un astérisque (*) sont obligatoires.</p>

      <form class="mt-6 space-y-6" @submit.prevent="submit">
        <div class="grid items-start gap-6 lg:grid-cols-2">
          <fieldset
            v-for="section in sections"
            :key="section.titre"
            :disabled="envoiEnCours"
            class="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
          >
            <legend class="float-left mb-4 w-full border-b border-slate-100 pb-3 text-base sm:text-lg font-semibold text-fchu-paisible">
              {{ section.titre }}
            </legend>

            <div class="clear-both grid gap-4 sm:grid-cols-2">
              <div
                v-for="champ in section.champs"
                :key="champ.cle"
                :class="{ 'sm:col-span-2': champ.type === 'textarea' }"
              >
                <label :for="champ.cle" class="mb-1.5 block text-sm font-medium text-slate-700">
                  {{ champ.libelle }}<span v-if="champ.requis" class="text-red-600"> *</span>
                  <span v-if="champ.facultatif" class="font-normal text-slate-500"> (facultatif)</span>
                </label>

                <select
                  v-if="champ.type === 'hopital'"
                  :id="champ.cle"
                  v-model="formulaire[champ.cle]"
                  :required="champ.requis"
                >
                  <option value="" disabled>Choisir un hôpital</option>
                  <option v-for="hopital in hopitaux" :key="hopital.id" :value="hopital.id">
                    {{ hopital.nom }}
                  </option>
                </select>
                <select
                  v-else-if="champ.type === 'fl' || champ.type === 'ff'"
                  :id="champ.cle"
                  v-model="formulaire[champ.cle]"
                  :required="champ.requis"
                >
                  <option value="" disabled>Choisir un facteur</option>
                  <option v-for="facteur in facteurs[champ.type]" :key="facteur.id" :value="facteur.id">
                    {{ libelleFacteur(champ.type, facteur) }}
                  </option>
                </select>
                <ValeurCalculee
                  v-else-if="champ.type === 'calcule'"
                  :id="champ.cle"
                  :valeur="affichage[champ.cle]"
                  :formule="FORMULES[champ.cle]"
                />
                <template v-else-if="champ.type === 'image'">
                  <input
                    :id="champ.cle"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    @change="choisirImage"
                  >
                  <p v-if="erreurImage" class="mt-1 text-xs text-red-700">{{ erreurImage }}</p>
                </template>
                <textarea
                  v-else-if="champ.type === 'textarea'"
                  :id="champ.cle"
                  v-model.trim="formulaire[champ.cle]"
                  rows="3"
                />
                <input
                  v-else
                  :id="champ.cle"
                  v-model.trim="formulaire[champ.cle]"
                  :type="champ.type || 'text'"
                  :min="champ.entier ? 1 : undefined"
                  :step="champ.entier ? 1 : 'any'"
                  :required="champ.requis"
                  :aria-describedby="champ.aide ? `${champ.cle}-aide` : undefined"
                >
                <p v-if="champ.aide" :id="`${champ.cle}-aide`" class="mt-1 text-xs text-slate-500">{{ champ.aide }}</p>
              </div>
            </div>
          </fieldset>
        </div>

        <div
          v-if="erreur"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <i class="fa-solid fa-circle-exclamation mt-0.5 shrink-0" aria-hidden="true"></i>
          <span>{{ erreur }}</span>
        </div>

        <div class="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
          <RouterLink
            to="/admin"
            class="w-full sm:w-auto text-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Annuler
          </RouterLink>
          <button
            type="submit"
            :disabled="envoiEnCours || televersementEnCours"
            class="w-full sm:w-auto cursor-pointer rounded-lg bg-fchu-paisible hover:bg-fchu-paisible-dark px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50"
          >
            {{ envoiEnCours ? 'Ajout en cours…' : 'Ajouter l’emplacement' }}
          </button>
        </div>
      </form>
    </main>
  </div>
</template>

<style scoped>
input,
select,
textarea {
  width: 100%;
  padding: 0.55rem 0.75rem;
  font-size: 0.875rem;
  color: #1e293b;
  background-color: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

input:focus,
select:focus,
textarea:focus {
  background-color: #ffffff;
  border-color: #122D5A;
}

input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid #122D5A;
  outline-offset: 2px;
}
</style>