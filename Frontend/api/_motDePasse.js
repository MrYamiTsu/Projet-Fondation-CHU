import bcrypt from 'bcrypt';

// Même coût que BCRYPT_ROUNDS dans Backend/src/services/auth.service.mjs.
const BCRYPT_ROUNDS = 12;

export function hacherMotDePasse(motDePasse) {
  return bcrypt.hash(motDePasse, BCRYPT_ROUNDS);
}
