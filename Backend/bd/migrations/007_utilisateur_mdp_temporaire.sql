-- ============================================================
-- Migration 007 : Mot de passe temporaire et changement obligatoire
-- ============================================================
-- Ajoute le témoin doit_changer_mdp sur la table utilisateur afin de
-- forcer la définition d'un nouveau mot de passe après une
-- réinitialisation effectuée par un administrateur.
-- Transactionnelle et rejouable sans effet de bord.

BEGIN;

ALTER TABLE utilisateur
  ADD COLUMN IF NOT EXISTS doit_changer_mdp BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;
