<script setup>
import { computed, reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import {
  validerHopital,
  LONGUEUR_MAX_ACRONYME,
  LONGUEUR_MAX_NOM,
  LONGUEUR_MAX_ADRESSE,
  LONGUEUR_MAX_VILLE,
  validerPhoto,
} from '../utils/validationHopital'
import { PROVINCES, PROVINCE_PAR_DEFAUT, lienGoogleMaps } from '../utils/adresseHopital'
import ChampTexte from './ChampTexte.vue'
import ChampPhoto from './ChampPhoto.vue'

const store = useHopitauxStore()
const toast = useToastStore()
const auth = useAuthStore()
const { envoiEnCours, erreurAjout, reconnexionRequise } = storeToRefs(store)

const FORMULAIRE_VIDE = {
  acronyme: '',
  nom: '',
  adresse: '',
  ville: '',
  province: PROVINCE_PAR_DEFAUT,
  code_postal: '',
  latitude: '',
  longitude: '',
}
const formulaire = reactive({ ...FORMULAIRE_VIDE })
const photo = ref(null)
const erreursChamps = ref({})
const lienCarte = computed(() => lienGoogleMaps(formulaire))

const idChamp = (champ) => `hopital-${champ.replace('_', '-')}`

function revaliderChamp(champ) {
  if (!erreursChamps.value[champ]) return

  const erreurs = { ...erreursChamps.value }
  const erreur = validerHopital(formulaire)[champ]
  if (erreur) erreurs[champ] = erreur
  else delete erreurs[champ]
  erreursChamps.value = erreurs
}

function erreurPhoto() {
  const erreur = validerPhoto(photo.value)
  return erreur ? { photo: erreur } : {}
}

function verifierPhoto() {
  const erreurs = { ...erreursChamps.value }
  delete erreurs.photo
  erreursChamps.value = { ...erreurs, ...erreurPhoto() }
}

function signalerErreurs(erreurs) {
  erreursChamps.value = { ...erreursChamps.value, ...erreurs }
  const premierChampInvalide = Object.keys(erreurs)[0]
  if (premierChampInvalide) document.getElementById(idChamp(premierChampInvalide))?.focus()
  return Boolean(premierChampInvalide)
}

async function ajouter() {
  erreursChamps.value = {}
  if (signalerErreurs({ ...validerHopital(formulaire), ...erreurPhoto() })) return

  const hopital = await store.ajouterHopital({ ...formulaire }, photo.value)
  if (!hopital) return

  toast.show(`Hôpital ajouté — ${hopital.nom}`)
  Object.assign(formulaire, FORMULAIRE_VIDE)
  photo.value = null
}
</script>

<template>
  <form
    aria-labelledby="titre-ajout-hopital"
    class="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    novalidate
    @submit.prevent="ajouter"
  >
    <h2 id="titre-ajout-hopital" class="text-base sm:text-lg font-semibold text-fchu-paisible">Ajouter un hôpital</h2>
    <p class="mt-1 text-xs text-slate-500">Les champs marqués d’un astérisque (*) sont obligatoires.</p>

    <fieldset :disabled="envoiEnCours" class="mt-4 space-y-4">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ChampTexte
          id="hopital-acronyme"
          v-model="formulaire.acronyme"
          libelle="Acronyme *"
          :erreur="erreursChamps.acronyme"
          required
          :maxlength="LONGUEUR_MAX_ACRONYME"
          @input="revaliderChamp('acronyme')"
        />
        <ChampTexte
          id="hopital-nom"
          class="sm:col-span-2"
          v-model="formulaire.nom"
          libelle="Nom *"
          :erreur="erreursChamps.nom"
          required
          :maxlength="LONGUEUR_MAX_NOM"
          @input="revaliderChamp('nom')"
        />
      </div>

      <ChampTexte
        id="hopital-adresse"
        v-model="formulaire.adresse"
        libelle="Numéro et rue *"
        aide="Ex. : 10 Rue de l’Espinay"
        :erreur="erreursChamps.adresse"
        required
        autocomplete="address-line1"
        :maxlength="LONGUEUR_MAX_ADRESSE"
        @input="revaliderChamp('adresse')"
      />

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChampTexte
          id="hopital-ville"
          v-model="formulaire.ville"
          libelle="Ville *"
          :erreur="erreursChamps.ville"
          required
          autocomplete="address-level2"
          :maxlength="LONGUEUR_MAX_VILLE"
          @input="revaliderChamp('ville')"
        />

        <div>
          <label for="hopital-province" class="mb-1 block text-sm font-medium text-slate-700">Province ou territoire *</label>
          <select
            id="hopital-province"
            v-model="formulaire.province"
            required
            autocomplete="address-level1"
            :aria-invalid="Boolean(erreursChamps.province)"
            :aria-describedby="erreursChamps.province ? 'hopital-province-erreur' : undefined"
            @change="revaliderChamp('province')"
          >
            <option v-for="province in PROVINCES" :key="province.code" :value="province.code">{{ province.nom }}</option>
          </select>
          <p v-if="erreursChamps.province" id="hopital-province-erreur" class="mt-1 text-sm text-red-700">
            {{ erreursChamps.province }}
          </p>
        </div>
      </div>

      <ChampTexte
        id="hopital-code-postal"
        v-model="formulaire.code_postal"
        libelle="Code postal"
        aide="Facultatif. Format : A1A 1A1"
        :erreur="erreursChamps.code_postal"
        autocomplete="postal-code"
        maxlength="7"
        @input="revaliderChamp('code_postal')"
      />

      <fieldset class="rounded-lg border border-slate-200 p-3" aria-describedby="hopital-coordonnees-aide">
        <legend class="px-1 text-sm font-medium">Position sur la carte</legend>
        <div class="grid grid-cols-2 gap-2">
          <ChampTexte
            id="hopital-latitude"
            v-model="formulaire.latitude"
            libelle="Latitude *"
            :erreur="erreursChamps.latitude"
            required
            autocomplete="off"
            @input="revaliderChamp('latitude')"
          />
          <ChampTexte
            id="hopital-longitude"
            v-model="formulaire.longitude"
            libelle="Longitude *"
            :erreur="erreursChamps.longitude"
            required
            autocomplete="off"
            @input="revaliderChamp('longitude')"
          />
        </div>
        <a
          :href="lienCarte"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-3 inline-block text-sm font-semibold text-fchu-paisible underline hover:text-fchu-paisible-dark"
        >
          Ouvrir l’adresse dans Google Maps<span class="sr-only"> (nouvel onglet)</span>
        </a>
        <ol id="hopital-coordonnees-aide" class="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-600">
          <li>Faites un clic droit sur le bâtiment, à l’endroit exact du point voulu.</li>
          <li>Cliquez sur les deux nombres en haut du menu (par exemple 46.76788, -71.28234) pour les copier.</li>
          <li>Collez le premier nombre dans Latitude et le second, avec son signe moins, dans Longitude.</li>
          <li>Si le menu n’apparaît pas, faites un clic gauche sur le lieu : les coordonnées s’affichent en bas.</li>
        </ol>
      </fieldset>

      <ChampPhoto
        id="hopital-photo"
        class="border-t border-slate-200 pt-4"
        v-model="photo"
        libelle="Photo (facultative)"
        aide="Affichée sur la carte de l’hôpital à l’accueil."
        :erreur="erreursChamps.photo"
        @update:model-value="verifierPhoto"
      />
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
      class="mt-4 w-full sm:w-auto cursor-pointer rounded-lg bg-fchu-paisible px-5 py-2.5 font-semibold text-white transition-colors hover:bg-fchu-paisible-dark disabled:opacity-50"
    >
      {{ envoiEnCours ? 'Ajout en cours…' : 'Ajouter l’hôpital' }}
    </button>
  </form>
</template>

<style scoped>
select {
  width: 100%;
  padding: 0.55rem 0.75rem;
  font-size: 0.875rem;
  color: #1e293b;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  background-color: #f8fafc;
}

select:focus {
  background-color: #ffffff;
  border-color: #122D5A;
}

select[aria-invalid='true'] {
  border-color: #b91c1c;
}

select:focus-visible {
  outline: 2px solid #122D5A;
  outline-offset: 2px;
}
</style>
