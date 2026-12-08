# Fondation CHU de Québec - Gestion des Espaces et Commandites

Plateforme web de consultation, de filtrage et d'administration des opportunités de toponymie et de commandite pour les établissements hospitaliers du CHU de Québec-Université Laval (CHUL, NCH, HSFA, HSS).

## Table des matières

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Structure du projet](#structure-du-projet)
- [Prérequis](#prérequis)
- [Installation et démarrage](#installation-et-démarrage)
  - [Variables d'environnement](#variables-denvironnement)
  - [Lancement en local](#lancement-en-local)
  - [Lancement avec Docker](#lancement-avec-docker)
- [Base de données](#base-de-données)
- [Scripts npm](#scripts-npm)
- [Tests](#tests)
- [Déploiement](#déploiement)

## Fonctionnalités

- **Carte et sites hospitaliers** : Sélection visuelle des établissements et filtrage des espaces associés.
- **Moteur de recherche et filtres** : Recherche textuelle, tri par secteur, disponibilité et plage de prix, avec synchronisation de l'URL via l'API History sans rechargement ni saut de page.
- **Fiches d'espaces** : Affichage des caractéristiques (dimensions, superficie ajustée, achalandage, valeur sur 15 ans, statut).
- **Réservation** : Formulaire de demande de réservation avec aperçu et téléversement d'image.
- **Gestion des comptes** : Authentification par jeton JWT, hachage des mots de passe avec bcrypt, et contrôle d'accès basé sur les rôles (utilisateur et administrateur).
- **Administration** : Interface de gestion du catalogue d'emplacements (ajout, édition, suppression).

## Stack technique

- **Frontend** : Vue 3 (Composition API), Pinia, Vue Router, Tailwind CSS v4, FontAwesome, Vite.
- **Serveur** : Node.js, Express 5, jsonwebtoken, bcrypt, pg (node-postgres).
- **Base de données** : PostgreSQL 16 (local ou Neon Database).
- **Fonctions serverless** : Endpoints situés dans `Frontend/api/` pour l'hébergement Vercel.
- **Tests** : Vitest, Supertest.
- **Conteneurisation** : Docker, Docker Compose.

## Structure du projet

```text
.
├── Backend/
│   ├── bd/                     # Schéma SQL et données initiales
│   │   ├── 01_creation_bd.sql
│   │   ├── 02_seed.sql
│   │   ├── 03_seed_etages.sql
│   │   └── migrations/
│   ├── src/
│   │   ├── controllers/        # Contrôleurs Express (auth, emplacements)
│   │   ├── middlewares/        # Validation et vérification des jetons
│   │   ├── models/             # Requêtes SQL
│   │   ├── routes/             # Définition des routes API
│   │   ├── db.mjs              # Configuration du pool PostgreSQL
│   │   └── server.mjs          # Point d'entrée de l'API
│   ├── tests/                  # Tests unitaires et d'intégration
│   └── package.json
├── Frontend/
│   ├── api/                    # Endpoints serverless pour Vercel
│   │   ├── auth/
│   │   ├── emplacements/
│   │   └── _db.js
│   ├── src/
│   │   ├── components/         # Composants d'interface réutilisables
│   │   ├── router/             # Définition des routes et gestion du défilement
│   │   ├── stores/             # Stores Pinia (auth, plots)
│   │   └── views/              # Vues principales (Home, PlotDetail, Reservation, Admin, Profil)
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml
├── package.json                # Scripts d'orchestration racine
└── README.md
```

## Prérequis

- Node.js 22.x ou version supérieure
- npm 10.x ou version supérieure
- PostgreSQL 16 (ou accès à une instance Neon)
- Docker et Docker Compose (optionnel)

## Installation et démarrage

### Variables d'environnement

Créer un fichier `.env` à la racine du projet à partir de `.env.example` :

```env
# Base de données (PostgreSQL local ou URL Neon)
DATABASE_URL=
PGHOST=localhost
PGPORT=5432
PGDATABASE=projet_integrateur
PGUSER=postgres
PGPASSWORD=postgres

# Authentification
JWT_SECRET=cle_secrete_jwt_a_modifier

# Serveur et frontend
PORT=3000
VITE_API_URL=http://localhost:3000
```

### Lancement en local

1. Installer les dépendances du projet et du backend :

```bash
npm install
npm --prefix Backend install
```

2. Démarrer simultanément le frontend et l'API :

```bash
npm run dev
```

- Frontend : http://localhost:5173
- API Express : http://localhost:3000

### Lancement avec Docker

Pour démarrer l'ensemble des services (PostgreSQL, API et frontend) :

```bash
docker compose up --build
```

## Base de données

Les scripts d'initialisation se trouvent dans `Backend/bd/` :

- `01_creation_bd.sql` : création des tables (`Hopital`, `FL`, `FF`, `Emplacement`, `Achalandage`, `Utilisateur`).
- `02_seed.sql` et `03_seed_etages.sql` : insertion des données initiales (les préfixes fixent l’ordre d’exécution au démarrage du conteneur).

Exécution manuelle avec `psql` :

```bash
psql -U postgres -d projet_integrateur -f Backend/bd/01_creation_bd.sql
psql -U postgres -d projet_integrateur -f Backend/bd/02_seed.sql
psql -U postgres -d projet_integrateur -f Backend/bd/03_seed_etages.sql
```

### Migrations

Les scripts de `Backend/bd/` ne s'exécutent qu'à la création d'une base. Pour une base existante (Neon ou volume Docker déjà créé), appliquer les scripts de `Backend/bd/migrations/` dans l'ordre. Ils sont transactionnels et rejouables sans effet de bord.

Avant la migration `001`, vérifier que la base contient bien les acronymes `CHUL`, `NCH`, `HSFA` et `HSS` (sinon l'hôpital concerné n'est pas renseigné) :

```bash
# Bash
psql "$DATABASE_URL" -c "select acronyme from hopital;"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/001_hopital_adresse_coordonnees.sql
```

```powershell
# PowerShell
psql $env:DATABASE_URL -c "select acronyme from hopital;"
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/001_hopital_adresse_coordonnees.sql
```

Avec Docker (Bash ou PowerShell), `Backend/bd` étant monté dans le conteneur :

```bash
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/001_hopital_adresse_coordonnees.sql'
```

La migration `002` rend l'acronyme d'un hôpital unique sans tenir compte de la casse (`CHUL` et `chul` sont des doublons). Avant de l'appliquer, vérifier qu'aucun doublon n'existe : la requête ne doit renvoyer aucune ligne. S'il en reste, la migration s'arrête sans rien modifier et liste les acronymes à corriger.

```bash
# Bash
psql "$DATABASE_URL" -c "select lower(acronyme), count(*) from hopital where acronyme is not null group by 1 having count(*) > 1;"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/002_hopital_acronyme_unique.sql
```

```powershell
# PowerShell
psql $env:DATABASE_URL -c "select lower(acronyme), count(*) from hopital where acronyme is not null group by 1 having count(*) > 1;"
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/002_hopital_acronyme_unique.sql
```

Avec Docker :

```bash
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/002_hopital_acronyme_unique.sql'
```

La migration `003` découpe l'adresse d'un hôpital en `adresse` (numéro et rue), `ville`, `province` (symbole de Postes Canada à 2 lettres) et `code_postal` (facultatif, format `A1A 1A1`). Les nouvelles colonnes sont facultatives : rien n'est supprimé. Seules les adresses de la forme « numéro et rue, Québec » (une seule virgule) et sans ville sont découpées (`ville` = `Québec`, `province` = `QC`) ; aucun code postal n'est inventé. Elle corrige aussi la position et le code postal de `CHUL`, `NCH`, `HSFA` et `HSS` avec les valeurs d'Adresses Québec, seulement si leurs coordonnées valent encore les valeurs approximatives d'origine et que leur code postal est vide.

**Appliquer `003` avant de déployer le code qui l'utilise.** Sans ces colonnes, la liste des hôpitaux et la carte continuent de fonctionner, mais l'ajout et la modification d'un hôpital échouent (erreur 500). L'inverse est sans risque : l'ancien code ignore les nouvelles colonnes.

Avant de l'appliquer :

1. Créer une sauvegarde ou une branche Neon de la base.
2. Voir quelles lignes seront découpées (`sera_decoupee` = `t`) ; celles à `f` garderont leur adresse telle quelle et devront être complétées depuis l'administration (ville et province obligatoires à la prochaine modification de l'adresse) :

```bash
# Bash
psql "$DATABASE_URL" -c "select id, acronyme, adresse, adresse ~ '^[^,]+, Québec$' as sera_decoupee from hopital order by id;"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/003_hopital_adresse_structuree.sql
psql "$DATABASE_URL" -c "select id, acronyme, adresse, ville, province, code_postal from hopital order by id;"
```

```powershell
# PowerShell
psql $env:DATABASE_URL -c "select id, acronyme, adresse, adresse ~ '^[^,]+, Québec$' as sera_decoupee from hopital order by id;"
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/003_hopital_adresse_structuree.sql
psql $env:DATABASE_URL -c "select id, acronyme, adresse, ville, province, code_postal from hopital order by id;"
```

Avec Docker :

```bash
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/003_hopital_adresse_structuree.sql'
```

Retour arrière (uniquement après avoir redéployé l'ancien code) : la ville est recollée à l'adresse, la province et le code postal sont perdus.

```sql
begin;
update hopital set adresse = adresse || ', ' || ville where ville is not null and adresse is not null;
alter table hopital
   drop constraint if exists check_hopital_province,
   drop constraint if exists check_hopital_code_postal,
   drop column if exists code_postal,
   drop column if exists province,
   drop column if exists ville;
commit;
```

La migration `004` ajoute la photo facultative d'un hôpital : `image_url` (adresse de l'image sur Cloudinary) et `image_public_id` (identifiant Cloudinary, utilisé pour la remplacer ou la supprimer). Les deux colonnes sont facultatives : les hôpitaux existants restent sans photo et la carte de l'accueil affiche une icône à la place. Aucune nouvelle variable d'environnement : les variables `CLOUDINARY_*` des plans d'étage sont réutilisées.

**Appliquer `004` avant de déployer le code qui l'utilise.** Sans ces colonnes, la liste des hôpitaux, la carte, l'ajout et la modification continuent de fonctionner, mais l'ajout, le remplacement et le retrait d'une photo échouent (erreur 500 ; une photo déjà envoyée à Cloudinary est alors supprimée). L'inverse est sans risque : l'ancien code ignore les nouvelles colonnes.

```bash
# Bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/004_hopital_image.sql
```

```powershell
# PowerShell
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/004_hopital_image.sql
```

Avec Docker :

```bash
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/004_hopital_image.sql'
```

Retour arrière (uniquement après avoir redéployé l'ancien code) : les liens vers les photos sont perdus, mais les images restent sur Cloudinary (dossier `hopitaux`) et doivent y être supprimées à la main.

```sql
begin;
alter table hopital
   drop column if exists image_public_id,
   drop column if exists image_url;
commit;
```

La migration `005` ajoute L'Hôtel-Dieu de Québec (`HDQ`, 11 Côte du Palais, Québec, QC, G1R 2J6), seulement si aucun hôpital n'a déjà l'acronyme `HDQ`, quelle que soit la casse. Elle ne modifie aucun hôpital existant et peut être appliquée avant ou après le déploiement.

```bash
# Bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/005_hopital_hdq.sql
```

```powershell
# PowerShell
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/005_hopital_hdq.sql
```

Avec Docker :

```bash
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/005_hopital_hdq.sql'
```

Retour arrière, seulement si aucun emplacement n'est rattaché à HDQ :

```sql
delete from hopital where acronyme = 'HDQ';
```

La migration `006` ajoute l'apparence d'un hôpital sur la carte de l'accueil : `icone` (classes Font Awesome, par exemple `fa-solid fa-eye`), `nom_court`, `specialite` et `quartier`. Les quatre colonnes sont facultatives et modifiables dans la fenêtre d'ajout ou de modification d'un hôpital. La migration remplit CHUL, HDQ, NCH, HSFA et HSS (trouvés par acronyme, quelle que soit la casse) avec leur apparence actuelle, sans écraser une valeur déjà remplie : elle peut être relancée sans risque. Attention : la relancer re-remplit, pour ces 5 hôpitaux d'origine, les champs d'apparence laissés vides (par exemple un quartier effacé dans la fenêtre de modification reprend sa valeur d'origine).

**Appliquer `006` avant de déployer le code qui l'utilise.** Sans ces colonnes, la liste des hôpitaux et la carte fonctionnent (avec l'icône par défaut et sans nom court, spécialité ni quartier), mais l'ajout et la modification d'un hôpital échouent (erreur 500). L'inverse est sans risque : l'ancien code ignore les nouvelles colonnes.

```bash
# Bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f Backend/bd/migrations/006_hopital_apparence.sql
```

```powershell
# PowerShell
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f Backend/bd/migrations/006_hopital_apparence.sql
```

Avec Docker :

```bash
docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/migrations/006_hopital_apparence.sql'
```

Retour arrière (uniquement après avoir redéployé l'ancien code) : l'apparence saisie est perdue.

```sql
begin;
alter table hopital
   drop column if exists quartier,
   drop column if exists specialite,
   drop column if exists nom_court,
   drop column if exists icone;
commit;
```

## Scripts npm

Commandes à la racine :

- `npm run dev` : lance le serveur et le frontend en parallèle avec rechargement à chaud.
- `npm run frontend:dev` : lance uniquement le frontend Vite.
- `npm run server:dev` : lance uniquement le serveur Express en mode surveillance (`--watch`).
- `npm run build` : compile le frontend pour la production dans le dossier `dist/`.
- `npm run start` : lance le serveur Express et le frontend.

Commandes pour le backend (`Backend/`) :

- `npm --prefix Backend run test` : exécute Vitest en mode interactif.
- `npm --prefix Backend run test:run` : exécute tous les tests une seule fois.
- `npm --prefix Backend run coverage` : génère le rapport de couverture de code.

## Tests

La suite de tests automatisés couvre les routes d'authentification, les middlewares de protection et la gestion des emplacements :

```bash
npm --prefix Backend run test:run
```

## Déploiement

Le projet est configuré pour un déploiement sur Vercel :

- Le build frontend est géré par Vite (`npm run build`).
- Les requêtes sous `/api/*` sont traitées par les fonctions serverless dans `Frontend/api/`.
- La variable `DATABASE_URL` doit être configurée dans les paramètres d'environnement de Vercel pour les environnements de production et de prévisualisation (Preview).
