const ENTITES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function echapperHtml(valeur) {
  return String(valeur ?? '').replace(/[&<>"']/g, (caractere) => ENTITES[caractere])
}
