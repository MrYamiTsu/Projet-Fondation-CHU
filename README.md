# Fondation du CHU de Québec — Plateforme de toponymie et commandites

Application web de consultation, de valorisation, de réservation et d'administration des opportunités de toponymie pour les établissements hospitaliers du CHU de Québec-Université Laval (`CHUL`, `HDQ`, `NCH`, `HSFA`, `HSS`).

---

## Table des matières

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture du dépôt](#architecture-du-dépôt)
- [Endpoints API](#endpoints-api)
- [Prérequis](#prérequis)
- [Installation et démarrage](#installation-et-démarrage)
- [Base de données et migrations](#base-de-données-et-migrations)
- [Scripts et tests](#scripts-et-tests)
- [Déploiement](#déploiement)

---

## Fonctionnalités

### Consultation publique
- **Carte interactive des établissements** : visualisation Leaflet des sites hospitaliers avec fiche résumée, photo, spécialité, quartier et sélection directe.
- **Catalogue filtrable et affichage progressif** : recherche textuelle, filtres par établissement, type d'espace, disponibilité et budget, synchronisés dans l'URL sans rechargement.
- **Fiches d'emplacements et plans d'étages** : dimensions, superficie ajustée, achalandage, localisation visuelle par repères (pins) sur les plans d'étage.
- **Méthodologie de valorisation toponymique** : explication transparente du calcul (facteur de localisation `FL`, facteur fonctionnel `FF`, facteur d'achalandage `FA`) et simulateur par durée d'engagement (5, 10, 15, 20 ou 25 ans).

### Espace donateur / utilisateur
- **Authentification JWT** : inscription, connexion, gestion de session sécurisée (`bcrypt` + jetons signés) et édition du profil.
- **Demandes de réservation** : sélection de période, formulaire de demande et suivi des statuts dans **Mes réservations**.

### Administration
- **Tableau de bord chiffré** : suivi en temps réel des emplacements, demandes en attente, réservations confirmées et valeur toponymique totale.
- **Gestion des emplacements** : création, édition, calcul automatique de la valorisation, placement de repères et suppression.
- **Gestion des établissements** : ajout et modification des hôpitaux (coordonnées GPS, adresse structurée, apparence sur la carte, photo hébergée sur Cloudinary).
- **Gestion des plans d'étages** : téléversement, remplacement et organisation des plans par hôpital.
- **Gestion des réservations et des comptes** : approbation/refus des demandes, gestion des rôles utilisateurs avec protection contre l'auto-rétrogradation administrateur.

---

## Stack technique

| Couche | Technologies |
| :--- | :--- |
| **Frontend** | Vue 3 (Composition API), Pinia, Vue Router, Tailwind CSS v4, Leaflet, Font Awesome, Vite |
| **Backend (local / Docker)** | Node.js 22+, Express 5, `pg` (node-postgres), `jsonwebtoken`, `bcrypt`, `multer` |
| **API Serverless (Vercel)** | Fonctions Node.js dans `Frontend/api/` (parité avec les routes Express) |
| **Base de données** | PostgreSQL 16 (instance locale, Docker ou Neon) |
| **Stockage médias** | Cloudinary (plans d'étages et photos d'établissements) |
| **Tests** | Vitest, Vue Test Utils, jsdom, Supertest |
| **Conteneurisation** | Docker, Docker Compose |

---

## Architecture du dépôt

```text
.
├── Backend/
│   ├── bd/
│   │   ├── 01_creation_bd.sql          # Schéma PostgreSQL initial
│   │   ├── 02_seed.sql                 # Données initiales (hôpitaux, emplacements, facteurs)
│   │   ├── 03_seed_etages.sql          # Données initiales des étages
│   │   └── migrations/                 # Migrations SQL transactionnelles (001 à 006)
│   ├── src/
│   │   ├── controllers/                # Contrôleurs Express
│   │   ├── middlewares/                # Authentification JWT et contrôle des rôles
│   │   ├── models/                     # Accès aux données SQL
│   │   ├── repository/                 # Requêtes spécialisées (étages)
│   │   ├── routes/                     # Définition des routes REST
│   │   ├── services/                   # Logique métier
│   │   ├── utils/                      # Cloudinary, validation d'adresse et d'apparence
│   │   ├── db.mjs                      # Pool de connexions PostgreSQL
│   │   └── server.mjs                  # Point d'entrée Express
│   └── tests/                          # Tests unitaires et d'intégration (Vitest + Supertest)
├── Frontend/
│   ├── api/                            # Fonctions serverless Vercel (/api/*)
│   ├── src/
│   │   ├── assets/                     # Charte graphique et styles globaux
│   │   ├── components/                 # Carte, catalogue, modales, valorisation, UI
│   │   ├── composables/                # Calculs toponymiques, affichage progressif
│   │   ├── router/                     # Routes, gardes et comportement de défilement
│   │   ├── stores/                     # Stores Pinia (auth, plots, hopitaux, etages, reservations)
│   │   ├── utils/                      # Helpers carte et validation
│   │   └── views/                      # Pages (Home, PlotDetail, Reservation, Admin, Profil, etc.)
│   └── tests/                          # Tests unitaires et composants (Vitest + Vue Test Utils)
├── docker-compose.yml                  # Orchestration PostgreSQL + Backend + Frontend
├── package.json                        # Scripts d'orchestration racine
└── .env.example                        # Modèle des variables d'environnement
```

---

## Endpoints API

Les routes sont exposées sur le serveur Express (`Backend/src/routes/`) en développement local et répliquées en fonctions serverless (`Frontend/api/`) pour Vercel.

| Préfixe | Responsabilité |
| :--- | :--- |
| `/api/auth` | Inscription, connexion, profil courant, gestion des utilisateurs et rôles (admin) |
| `/api/hopitaux` | Liste, détail, création, modification, apparence carte et photo Cloudinary |
| `/api/emplacements` | Catalogue, détail, création, modification et suppression d'emplacements |
| `/api/etages` | Liste des étages par hôpital et téléversement de plans Cloudinary |
| `/api/pins` | Positionnement des repères d'emplacements sur les plans d'étage |
| `/api/reservations` | Création de demandes, consultation personnelle et validation/refus (admin) |

---

## Prérequis

- **Node.js** `>= 22.18`
- **npm** `>= 10`
- **PostgreSQL 16** (local ou base Neon)
- **Compte Cloudinary** (requis pour le téléversement de photos et plans d'étages)
- **Docker** et **Docker Compose** (optionnel)

---

## Installation et démarrage

### 1. Configuration de l'environnement

Copier le modèle `.env.example` vers `.env` à la racine du dépôt et renseigner les valeurs :

```env
# Serveur backend
PORT=3000
HOST=127.0.0.1

# Base de données (utiliser DATABASE_URL pour Neon, ou les variables PG* en local)
DATABASE_URL=
PGHOST=localhost
PGPORT=5432
PGDATABASE=projet_integrateur
PGUSER=postgres
PGPASSWORD=votre_mot_de_passe

# Sécurité
JWT_SECRET=cle_secrete_longue_et_aleatoire

# Frontend
VITE_API_URL=http://localhost:3000

# Cloudinary (plans d'étages et photos d'hôpitaux)
CLOUDINARY_CLOUD_NAME=votre_cloud_name
CLOUDINARY_API_KEY=votre_api_key
CLOUDINARY_API_SECRET=votre_api_secret
```

### 2. Lancement en local

```bash
# Installer les dépendances (racine, Frontend via postinstall, puis Backend)
npm install
npm --prefix Backend install

# Démarrer simultanément l'API Express et le serveur Vite
npm run dev
```

- **Application Frontend** : `http://localhost:5173`
- **API Backend** : `http://localhost:3000`

### 3. Lancement avec Docker

Démarre PostgreSQL (avec initialisation automatique des scripts `Backend/bd/`), l'API et le frontend :

```bash
docker compose up --build
```

---

## Base de données et migrations

### Initialisation d'une base vierge

Exécuter les scripts de `Backend/bd/` dans l'ordre :

```bash
psql -U postgres -d projet_integrateur -v ON_ERROR_STOP=1 -f Backend/bd/01_creation_bd.sql
psql -U postgres -d projet_integrateur -v ON_ERROR_STOP=1 -f Backend/bd/02_seed.sql
psql -U postgres -d projet_integrateur -v ON_ERROR_STOP=1 -f Backend/bd/03_seed_etages.sql
```

### Migrations incrémentales (base existante / Neon)

Les scripts de `Backend/bd/` ne s'exécutent qu'à la création initiale d'un volume. Sur une base déjà existante, appliquer les migrations de `Backend/bd/migrations/` dans l'ordre. Elles sont transactionnelles et conçues pour être rejouées sans effet de bord destructif.

| Migration | Objet | Ordre de déploiement |
| :--- | :--- | :--- |
| `001_hopital_adresse_coordonnees.sql` | Ajoute l'adresse et les coordonnées GPS des hôpitaux initiaux (`CHUL`, `NCH`, `HSFA`, `HSS`). | Avant ou après déploiement |
| `002_hopital_acronyme_unique.sql` | Impose l'unicité insensible à la casse sur `hopital.acronyme`. | Après vérification d'absence de doublons |
| `003_hopital_adresse_structuree.sql` | Découpe l'adresse en `adresse`, `ville`, `province`, `code_postal` et affine les coordonnées. | **Avant déploiement du code** |
| `004_hopital_image.sql` | Ajoute `image_url` et `image_public_id` (Cloudinary) sur `hopital`. | **Avant déploiement du code** |
| `005_hopital_hdq.sql` | Insère L'Hôtel-Dieu de Québec (`HDQ`) si absent. | Avant ou après déploiement |
| `006_hopital_apparence.sql` | Ajoute `icone`, `nom_court`, `specialite`, `quartier` sur `hopital` et initialise les 5 sites. | **Avant déploiement du code** |
| `009_reservation_prix.sql` | Ajoute `prix` sur `reservation` et remplit les réservations existantes avec la valeur actuelle. | **Avant déploiement du code** |
| `010_reservation_prix_annuel.sql` | Recalcule `prix` en années : valeur annuelle × nombre d'années, une année entamée comptant comme une année entière. | **Avant déploiement du code** |
| `011_hopital_actif.sql` | Ajoute `actif` (vrai par défaut) sur `hopital` : un hôpital inactif est masqué au public et n'accepte plus de nouvelle réservation. | **Avant déploiement du code** |
| `012_emplacement_actif.sql` | Ajoute `actif` (vrai par défaut) sur `emplacement` : un emplacement inactif est masqué au public et n'accepte plus de nouvelle réservation. | **Avant déploiement du code** |
| `013_etage_actif.sql` | Ajoute `actif` (vrai par défaut) sur `etage` : un étage inactif est masqué au public, son plan et ses repères sont conservés. | **Avant déploiement du code** |

#### Exécution d'une migration

```bash
# Bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/<fichier>.sql
```

```powershell
# PowerShell
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/<fichier>.sql
```

```bash
# Docker
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/<fichier>.sql'
```

<details>
<summary>Vérifications préalables et scripts de retour arrière (migrations 001 à 006)</summary>

**Pré-vérification `001`** — Vérifier la présence des acronymes attendus (`CHUL`, `NCH`, `HSFA`, `HSS`) :
```sql
SELECT acronyme FROM hopital;
```

**Pré-vérification `002`** — Aucune ligne ne doit être retournée (sinon la migration annule la transaction et liste les doublons) :
```sql
SELECT lower(acronyme), count(*)
FROM hopital
WHERE acronyme IS NOT NULL
GROUP BY 1
HAVING count(*) > 1;
```

**Pré-vérification `003`** — Créer une sauvegarde ou une branche Neon, puis vérifier les lignes qui seront découpées automatiquement (`sera_decoupee = t`) :
```sql
SELECT id, acronyme, adresse, adresse ~ '^[^,]+, Québec$' AS sera_decoupee
FROM hopital
ORDER BY id;
```

**Retour arrière `003`** *(après redéploiement de l'ancien code uniquement — `province` et `code_postal` sont perdus)* :
```sql
BEGIN;
UPDATE hopital SET adresse = adresse || ', ' || ville WHERE ville IS NOT NULL AND adresse IS NOT NULL;
ALTER TABLE hopital
  DROP CONSTRAINT IF EXISTS check_hopital_province,
  DROP CONSTRAINT IF EXISTS check_hopital_code_postal,
  DROP COLUMN IF EXISTS code_postal,
  DROP COLUMN IF EXISTS province,
  DROP COLUMN IF EXISTS ville;
COMMIT;
```

**Retour arrière `004`** *(les images restent dans le dossier `hopitaux` sur Cloudinary et doivent y être supprimées manuellement)* :
```sql
BEGIN;
ALTER TABLE hopital
  DROP COLUMN IF EXISTS image_public_id,
  DROP COLUMN IF EXISTS image_url;
COMMIT;
```

**Retour arrière `005`** *(uniquement si aucun emplacement n'est rattaché à `HDQ`)* :
```sql
DELETE FROM hopital WHERE acronyme = 'HDQ';
```

**Note `006`** — Relancer `006` réinitialise les champs d'apparence laissés vides sur les 5 hôpitaux d'origine sans écraser les champs déjà remplis.

**Retour arrière `006`** *(après redéploiement de l'ancien code uniquement)* :
```sql
BEGIN;
ALTER TABLE hopital
  DROP COLUMN IF EXISTS quartier,
  DROP COLUMN IF EXISTS specialite,
  DROP COLUMN IF EXISTS nom_court,
  DROP COLUMN IF EXISTS icone;
COMMIT;
```

</details>

---

## Scripts et tests

### Scripts npm

| Commande | Scope | Description |
| :--- | :--- | :--- |
| `npm run dev` | Racine | Lance le backend Express et le frontend Vite en parallèle |
| `npm run server:dev` | Racine | Lance uniquement le backend en mode `--watch` |
| `npm run frontend:dev` | Racine | Lance uniquement le serveur de développement Vite |
| `npm run build` | Racine | Compile le frontend pour la production (`dist/`) |
| `npm --prefix Backend run test:run` | Backend | Exécute la suite de tests API, services et modèles |
| `npm --prefix Backend run coverage` | Backend | Génère le rapport de couverture Backend |
| `npm --prefix Frontend run test:run` | Frontend | Exécute la suite de tests composants, stores et endpoints Vercel |
| `npm --prefix Frontend run format` | Frontend | Formate `Frontend/src/` avec Prettier |

### Exécution complète des tests

```bash
npm --prefix Backend run test:run
npm --prefix Frontend run test:run
```

Les deux suites utilisent **Vitest** et couvrent l'authentification, les permissions administrateur, la validation d'adresse et d'apparence, les calculs de valorisation, les réservations, la carte interactive, l'affichage progressif et la parité des endpoints Vercel.

---

## Déploiement

Le projet est prévu pour être déployé sur **Vercel** avec une base **PostgreSQL Neon** et **Cloudinary** pour les médias :

1. Appliquer les migrations SQL requises (`003`, `004`, `006`, `009`, `010`, `011`, `012`, `013` en particulier) sur la base cible **avant** de déployer le nouveau code.
2. Configurer les variables d'environnement dans Vercel (Production et Preview) :
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
3. Vercel compile l'application Vite (`npm run build`) et expose automatiquement les fonctions serverless de `Frontend/api/` sous `/api/*`.
