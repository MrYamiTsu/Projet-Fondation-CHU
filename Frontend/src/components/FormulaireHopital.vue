<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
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
  LONGUEUR_MAX_ICONE,
  LONGUEUR_MAX_NOM_COURT,
  LONGUEUR_MAX_SPECIALITE,
  LONGUEUR_MAX_QUARTIER,
  FORMAT_ICONE,
  validerPhoto,
} from '../utils/validationHopital'
import { ICONE_PAR_DEFAUT } from '../utils/hopitauxCarte'
import { PROVINCES, PROVINCE_PAR_DEFAUT, lienGoogleMaps } from '../utils/adresseHopital'
import ChampTexte from './ChampTexte.vue'
import ChampPhoto from './ChampPhoto.vue'

const props = defineProps({
  hopital: { type: Object, default: null },
})
const emit = defineEmits(['enregistre', 'annuler'])

const store = useHopitauxStore()
const toast = useToastStore()
const auth = useAuthStore()
const { envoiEnCours, erreurEnvoi, reconnexionRequise } = storeToRefs(store)

const FORMULAIRE_VIDE = {
  acronyme: '',
  nom: '',
  adresse: '',
  ville: '',
  province: PROVINCE_PAR_DEFAUT,
  code_postal: '',
  latitude: '',
  longitude: '',
  icone: '',
  nom_court: '',
  specialite: '',
  quartier: '',
}
const formulaire = reactive(
  Object.fromEntries(
    Object.entries(FORMULAIRE_VIDE).map(([champ, defaut]) => [
      champ,
      props.hopital?.[champ] == null ? defaut : String(props.hopital[champ]),
    ]),
  ),
)
const photo = ref(null)
const erreursChamps = ref({})
const ajoutSansPhoto = ref(false)
const boutonFermer = ref(null)
const lienCarte = computed(() => lienGoogleMaps(formulaire))
const apercuIcone = computed(() => {
  const icone = formulaire.icone.trim()
  return FORMAT_ICONE.test(icone) ? icone : ICONE_PAR_DEFAUT
})
const libelleEnvoi = computed(() => {
  if (props.hopital) return envoiEnCours.value ? 'Enregistrement…' : 'Enregistrer les modifications'
  return envoiEnCours.value ? 'Ajout en cours…' : 'Ajouter l’hôpital'
})

const idChamp = (champ) => `hopital-${champ.replace('_', '-')}`

onMounted(() => {
  erreurEnvoi.value = ''
  reconnexionRequise.value = false
})

function validerChamp(champ) {
  const erreurs = { ...erreursChamps.value }
  const erreur = validerHopital(formulaire)[champ]
  if (erreur) erreurs[champ] = erreur
  else delete erreurs[champ]
  erreursChamps.value = erreurs
}

function revaliderChamp(champ) {
  if (erreursChamps.value[champ]) validerChamp(champ)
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

function envoyer() {
  return props.hopital
    ? store.modifierHopital(props.hopital.id, { ...formulaire })
    : store.ajouterHopital({ ...formulaire }, photo.value)
}

async function enregistrer() {
  erreursChamps.value = {}
  if (signalerErreurs({ ...validerHopital(formulaire), ...erreurPhoto() })) return

  const hopital = await envoyer()
  if (!hopital) return
  if (erreurEnvoi.value) {
    ajoutSansPhoto.value = true
    await nextTick()
    boutonFermer.value.focus()
    return
  }

  toast.show(`Hôpital ${props.hopital ? 'modifié' : 'ajouté'} — ${hopital.nom}`)
  emit('enregistre', hopital)
}

function seReconnecter() {
  emit('annuler')
  auth.openLogin()
}
</script>

<template>
  <div v-if="ajoutSansPhoto" class="p-6">
    <h2 id="titre-formulaire-hopital" class="text-lg font-bold text-fchu-paisible">Hôpital ajouté sans sa photo</h2>
    <p role="alert" class="mt-3 text-sm text-red-700">{{ erreurEnvoi }}</p>
    <div class="mt-5 flex justify-end border-t border-slate-200 pt-4">
      <button
        ref="boutonFermer"
        type="button"
        class="cursor-pointer rounded-xl bg-fchu-paisible px-5 py-2.5 text-sm font-semibold text-white hover:bg-fchu-paisible-dark"
        @click="emit('annuler')"
      >
        Fermer
      </button>
    </div>
  </div>
  <form
    v-else
    aria-labelledby="titre-formulaire-hopital"
    class="p-6"
    novalidate
    @submit.prevent="enregistrer"
  >
    <h2 id="titre-formulaire-hopital" class="text-base sm:text-lg font-semibold text-fchu-paisible">
      {{ hopital ? `Modifier ${hopital.acronyme || hopital.nom}` : 'Ajouter un hôpital' }}
    </h2>
    <p class="mt-1 text-xs text-slate-500">Les champs marqués d’un astérisque (*) sont obligatoires.</p>

    <div class="mt-4 space-y-4">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ChampTexte
          id="hopital-acronyme"
          v-model="formulaire.acronyme"
          libelle="Acronyme *"
          :erreur="erreursChamps.acronyme"
          required
          :maxlength="LONGUEUR_MAX_ACRONYME"
          @blur="validerChamp('acronyme')"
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
          @blur="validerChamp('nom')"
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
        @blur="validerChamp('adresse')"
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
          @blur="validerChamp('ville')"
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
            @change="validerChamp('province')"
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
        @blur="validerChamp('code_postal')"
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
            @blur="validerChamp('latitude')"
            @input="revaliderChamp('latitude')"
          />
          <ChampTexte
            id="hopital-longitude"
            v-model="formulaire.longitude"
            libelle="Longitude *"
            :erreur="erreursChamps.longitude"
            required
            autocomplete="off"
            @blur="validerChamp('longitude')"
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

      <fieldset class="space-y-4 rounded-lg border border-slate-200 p-3">
        <legend class="px-1 text-sm font-medium">Apparence sur la carte (facultatif)</legend>
        <ChampTexte
          id="hopital-icone"
          v-model="formulaire.icone"
          libelle="Icône"
          aide="Nom d’icône Font Awesome, par exemple fa-solid fa-eye. Vide : icône d’hôpital par défaut. "
          :erreur="erreursChamps.icone"
          autocomplete="off"
          spellcheck="false"
          :maxlength="LONGUEUR_MAX_ICONE"
          @blur="validerChamp('icone')"
          @input="revaliderChamp('icone')"
        >
          <template #aide>
            <a
              href="https://fontawesome.com/v6/search?o=r&m=free"
              target="_blank"
              rel="noopener noreferrer"
              class="font-medium text-fchu-paisible underline"
            >Trouver une icône<span class="sr-only"> (s’ouvre dans un nouvel onglet)</span></a>
            : copiez le nom affiché, par exemple fa-solid fa-heart-pulse.
          </template>
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-fchu-paisible-soft text-lg text-fchu-paisible"
            aria-hidden="true"
          >
            <i :class="apercuIcone"></i>
          </span>
        </ChampTexte>
        <ChampTexte
          id="hopital-nom-court"
          v-model="formulaire.nom_court"
          libelle="Nom court"
          :erreur="erreursChamps.nom_court"
          :maxlength="LONGUEUR_MAX_NOM_COURT"
          @blur="validerChamp('nom_court')"
          @input="revaliderChamp('nom_court')"
        />
        <ChampTexte
          id="hopital-specialite"
          v-model="formulaire.specialite"
          libelle="Spécialité"
          :erreur="erreursChamps.specialite"
          :maxlength="LONGUEUR_MAX_SPECIALITE"
          @blur="validerChamp('specialite')"
          @input="revaliderChamp('specialite')"
        />
        <ChampTexte
          id="hopital-quartier"
          v-model="formulaire.quartier"
          libelle="Quartier"
          :erreur="erreursChamps.quartier"
          :maxlength="LONGUEUR_MAX_QUARTIER"
          @blur="validerChamp('quartier')"
          @input="revaliderChamp('quartier')"
        />
      </fieldset>

      <ChampPhoto
        v-if="!hopital"
        id="hopital-photo"
        class="border-t border-slate-200 pt-4"
        v-model="photo"
        libelle="Photo (facultative)"
        aide="Affichée sur la carte de l’hôpital à l’accueil."
        :erreur="erreursChamps.photo"
        @update:model-value="verifierPhoto"
      />
    </div>

    <div v-if="erreurEnvoi" role="alert" class="mt-3 text-sm text-red-700">
      <p>{{ erreurEnvoi }}</p>
      <button v-if="reconnexionRequise" type="button" class="mt-2 underline" @click="seReconnecter">
        Se reconnecter
      </button>
    </div>

    <div class="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
      <button
        type="button"
        :aria-disabled="envoiEnCours"
        class="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 aria-disabled:cursor-wait aria-disabled:opacity-50"
        @mousedown.prevent
        @click="emit('annuler')"
      >
        Annuler
      </button>
      <button
        type="submit"
        :aria-disabled="envoiEnCours"
        class="cursor-pointer rounded-xl bg-fchu-paisible px-5 py-2.5 text-sm font-semibold text-white hover:bg-fchu-paisible-dark aria-disabled:cursor-wait aria-disabled:opacity-50"
      >
        {{ libelleEnvoi }}
      </button>
    </div>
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
  border-color: var(--color-fchu-paisible);
}

select[aria-invalid='true'] {
  border-color: #b91c1c;
}

select:focus-visible {
  outline: 2px solid var(--color-fchu-paisible);
  outline-offset: 2px;
}
</style>
