<script setup>
import { reactive, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useHopitauxStore } from '../stores/hopitaux'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import {
  validerHopital,
  validerAdresse,
  validerCoordonnees,
  LONGUEUR_MAX_ACRONYME,
  LONGUEUR_MAX_NOM,
  LONGUEUR_MAX_ADRESSE,
  LONGUEUR_MAX_VILLE,
} from '../utils/validationHopital'
import { PROVINCES, PROVINCE_PAR_DEFAUT } from '../utils/adresseHopital'
import ChampTexte from './ChampTexte.vue'
import ApercuLocalisation from './ApercuLocalisation.vue'

const store = useHopitauxStore()
const toast = useToastStore()
const auth = useAuthStore()
const { envoiEnCours, erreurAjout, reconnexionRequise, localisation, localisationEnCours, erreurLocalisation } =
  storeToRefs(store)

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
const erreursChamps = ref({})
const champsLocalises = new Set()

const idChamp = (champ) => `hopital-${champ.replace('_', '-')}`

function revaliderChamps(erreursAJour, champs) {
  if (!champs.some((champ) => erreursChamps.value[champ])) return

  const erreurs = { ...erreursChamps.value }
  champs.forEach((champ) => {
    if (erreursAJour[champ]) erreurs[champ] = erreursAJour[champ]
    else delete erreurs[champ]
  })
  erreursChamps.value = erreurs
}

function revaliderChamp(champ) {
  revaliderChamps(validerHopital(formulaire), [champ])
}

function revaliderCoordonnees() {
  revaliderChamps(validerCoordonnees(formulaire), ['latitude', 'longitude'])
}

function remplirDepuisLocalisation(champ, valeur) {
  formulaire[champ] = valeur
  champsLocalises.add(champ)
}

function oublierChampsLocalises() {
  champsLocalises.forEach((champ) => {
    formulaire[champ] = ''
  })
  champsLocalises.clear()
}

function modifierCoordonnee() {
  champsLocalises.delete('latitude')
  champsLocalises.delete('longitude')
  revaliderCoordonnees()
}

function modifierAdresse(champ) {
  champsLocalises.delete(champ)
  oublierChampsLocalises()
  revaliderChamp(champ)
  store.effacerLocalisation()
}

function signalerErreurs(erreurs) {
  erreursChamps.value = { ...erreursChamps.value, ...erreurs }
  const premierChampInvalide = Object.keys(erreurs)[0]
  if (premierChampInvalide) document.getElementById(idChamp(premierChampInvalide))?.focus()
  return Boolean(premierChampInvalide)
}

async function localiser() {
  if (signalerErreurs(validerAdresse(formulaire))) return

  await store.localiserAdresse(formulaire)
  if (!localisation.value) return

  const { latitude, longitude, codePostal } = localisation.value
  remplirDepuisLocalisation('latitude', String(latitude))
  remplirDepuisLocalisation('longitude', String(longitude))
  if (codePostal && formulaire.code_postal.trim() === '') remplirDepuisLocalisation('code_postal', codePostal)
  revaliderCoordonnees()
  revaliderChamp('code_postal')
}

async function ajouter() {
  erreursChamps.value = {}
  if (signalerErreurs(validerHopital(formulaire))) return

  const hopital = await store.ajouterHopital({ ...formulaire })
  if (!hopital) return

  toast.show(`Hôpital ajouté — ${hopital.nom}`)
  Object.assign(formulaire, FORMULAIRE_VIDE)
  champsLocalises.clear()
  store.effacerLocalisation()
}
</script>

<template>
  <form
    aria-labelledby="titre-ajout-hopital"
    class="rounded-xl border border-slate-200 bg-white p-5"
    novalidate
    @submit.prevent="ajouter"
  >
    <h2 id="titre-ajout-hopital" class="text-lg font-semibold">Ajouter un hôpital</h2>
    <p class="mt-1 text-xs text-slate-500">Les champs marqués d’un astérisque (*) sont obligatoires.</p>

    <fieldset :disabled="envoiEnCours" class="mt-3 space-y-4">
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
        v-model="formulaire.nom"
        libelle="Nom *"
        :erreur="erreursChamps.nom"
        required
        :maxlength="LONGUEUR_MAX_NOM"
        @input="revaliderChamp('nom')"
      />
      <ChampTexte
        id="hopital-adresse"
        v-model="formulaire.adresse"
        libelle="Numéro et rue *"
        aide="Ex. : 10 Rue de l’Espinay"
        :erreur="erreursChamps.adresse"
        required
        autocomplete="address-line1"
        :maxlength="LONGUEUR_MAX_ADRESSE"
        @input="modifierAdresse('adresse')"
      />
      <ChampTexte
        id="hopital-ville"
        v-model="formulaire.ville"
        libelle="Ville *"
        :erreur="erreursChamps.ville"
        required
        autocomplete="address-level2"
        :maxlength="LONGUEUR_MAX_VILLE"
        @input="modifierAdresse('ville')"
      />

      <div>
        <label for="hopital-province" class="mb-1 block text-sm font-medium">Province ou territoire *</label>
        <select
          id="hopital-province"
          v-model="formulaire.province"
          required
          autocomplete="address-level1"
          :aria-invalid="Boolean(erreursChamps.province)"
          :aria-describedby="erreursChamps.province ? 'hopital-province-erreur' : undefined"
          @change="modifierAdresse('province')"
        >
          <option v-for="province in PROVINCES" :key="province.code" :value="province.code">{{ province.nom }}</option>
        </select>
        <p v-if="erreursChamps.province" id="hopital-province-erreur" class="mt-1 text-sm text-red-700">
          {{ erreursChamps.province }}
        </p>
      </div>

      <ChampTexte
        id="hopital-code-postal"
        v-model="formulaire.code_postal"
        libelle="Code postal"
        aide="Facultatif. Format : A1A 1A1"
        :erreur="erreursChamps.code_postal"
        autocomplete="postal-code"
        maxlength="7"
        @input="modifierAdresse('code_postal')"
      />

      <fieldset class="rounded-lg border border-slate-200 p-3" aria-describedby="hopital-coordonnees-aide">
        <legend class="px-1 text-sm font-medium">Position sur la carte</legend>
        <p id="hopital-coordonnees-aide" class="text-xs text-slate-500">
          Facultatif. Laissez vide pour localiser l’adresse automatiquement, ou cliquez sur Localiser puis ajustez
          la position.
        </p>
        <div class="mt-2 grid grid-cols-2 gap-2">
          <ChampTexte
            id="hopital-latitude"
            v-model="formulaire.latitude"
            libelle="Latitude"
            :erreur="erreursChamps.latitude"
            autocomplete="off"
            @input="modifierCoordonnee"
          />
          <ChampTexte
            id="hopital-longitude"
            v-model="formulaire.longitude"
            libelle="Longitude"
            :erreur="erreursChamps.longitude"
            autocomplete="off"
            @input="modifierCoordonnee"
          />
        </div>
        <button
          type="button"
          class="mt-3 rounded-lg border border-teal-800 px-3 py-1.5 text-sm font-semibold text-teal-800 hover:bg-teal-50"
          :aria-busy="localisationEnCours"
          @click="localiser"
        >
          {{ localisationEnCours ? 'Localisation…' : 'Localiser' }}
        </button>
        <ApercuLocalisation :localisation="localisation" :chargement="localisationEnCours" :erreur="erreurLocalisation" />
      </fieldset>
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
</template>

<style scoped>
select {
  width: 100%;
  padding: 0.55rem 0.75rem;
  border: 1px solid #94a3b8;
  border-radius: 0.4rem;
  background-color: #fff;
}

select[aria-invalid='true'] {
  border-color: #b91c1c;
}

select:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}
</style>
