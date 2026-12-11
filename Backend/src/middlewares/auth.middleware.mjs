export function validateLogin(req, res, next) {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== 'string' ||
    email.trim() === '' ||
    typeof password !== 'string' ||
    password === ''
  ) {
    const erreur = new Error(
      "Email et mot de passe obligatoires"
    );
    erreur.status = 400;
    return next(erreur);
  }

  next();
}
import jwt from 'jsonwebtoken';

function verifierJeton(req, next, accepterMdpTemporaire) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const erreur = new Error("Utilisateur non authentifié");
    erreur.status = 401;
    return next(erreur);
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;
  } catch (erreur) {
    const authErreur = new Error("Token invalide ou expiré");
    authErreur.status = 401;
    return next(authErreur);
  }

  if (req.user.doit_changer_mdp && !accepterMdpTemporaire) {
    const erreur = new Error("Vous devez changer votre mot de passe");
    erreur.status = 403;
    return next(erreur);
  }

  next();
}

export function verifyToken(req, res, next) {
  return verifierJeton(req, next, false);
}

export function verifyTokenForPasswordChange(req, res, next) {
  return verifierJeton(req, next, true);
}
export function requireAdminSiTous(req, res, next) {
  if (req.query?.tous !== 'true') {
    return next();
  }

  return verifyToken(req, res, (erreur) => (erreur ? next(erreur) : requireAdmin(req, res, next)));
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    const erreur = new Error("Utilisateur non authentifié");
    erreur.status = 401;
    return next(erreur);
  }

  if (req.user.role !== 'admin') {
    const erreur = new Error(
      "Accès refusé : droits administrateur requis"
    );
    erreur.status = 403;
    return next(erreur);
  }

  return next();
}


function erreurValidation(message) {
  const erreur = new Error(message);
  erreur.status = 400;
  return erreur;
}

function erreurIdentite({ nom, prenom, email }) {
  if (
    typeof nom !== 'string' ||
    nom.trim() === '' ||
    nom.trim().length > 100 ||
    typeof prenom !== 'string' ||
    prenom.trim() === '' ||
    prenom.trim().length > 100
  ) {
    return erreurValidation("Nom ou prénom invalide");
  }

  if (
    typeof email !== 'string' ||
    email.trim().length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return erreurValidation("Adresse email invalide");
  }

  return null;
}

export function validateRegister(req, res, next) {
  const body = req.body ?? {};
  const erreur = erreurIdentite(body);
  if (erreur) {
    return next(erreur);
  }

  if (typeof body.password !== 'string' || body.password.length < 8) {
    return next(erreurValidation("Le mot de passe doit contenir au moins 8 caractères."));
  }

  next();
}

export function validateInvitation(req, res, next) {
  const erreur = erreurIdentite(req.body ?? {});
  return erreur ? next(erreur) : next();
}
