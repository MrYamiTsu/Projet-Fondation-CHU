import { computed, ref } from 'vue'

export const TAILLE_LOT = 12

// Le nombre affiché ne revient pas à un lot quand la liste change, pour qu'une modification ne fasse pas perdre la position.
export function useAffichageProgressif(liste, taille = TAILLE_LOT) {
  const nombre = ref(taille)
  const visibles = computed(() => liste.value.slice(0, nombre.value))
  const resteAfficher = computed(() => nombre.value < liste.value.length)

  function afficherPlus() {
    if (resteAfficher.value) nombre.value += taille
  }

  return { visibles, resteAfficher, afficherPlus }
}
