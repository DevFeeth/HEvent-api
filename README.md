# HEvent API

API de billetterie d'événements (cours Technologies Back-end et Cloud, Henallux) : Maxime, Nolan et Florian.

Ce fichier explique comment installer et lancer le projet.

## Ce qu'il faut avoir

- **Docker Desktop**, lancé
- **Node.js 24** (seulement pour réinitialiser la base, régénérer le Swagger ou lancer les tests Bruno en ligne de commande)
- Les ports **3001** (API) et **5432** (PostgreSQL) libres. Si un PostgreSQL tourne déjà sur le PC, il faut l'arrêter.

## 1. Le fichier `.env`

Le `.env` est fourni dans le zip, il doit être à la racine du projet (à côté de `compose.yml`). Il n'est pas sur git.

Il faut garder **ce `.env`-là** : les mots de passe des comptes de test ont été hachés avec son `PEPPER`. Avec un autre `PEPPER`, plus personne ne peut se connecter.

Si besoin, `.env.example` montre les variables attendues :

| Variable | À quoi ça sert |
|---|---|
| `USERDB`, `PASSWORDDB`, `DBNAME` | Utilisateur, mot de passe et nom de la base PostgreSQL |
| `DATABASE_URL` | Adresse de la base vue depuis le PC (`postgresql://USERDB:PASSWORDDB@localhost:5432/DBNAME`), pour `npm run initDB` et le lancement sans Docker |
| `PEPPER` | Secret ajouté aux mots de passe avant le hash |
| `JWT_SECRET` | Secret qui signe les tokens de connexion |
| `QR_SECRET` | Secret qui signe les QR codes des billets |

## 2. Lancer l'API

À la racine du projet :

```bash
docker compose up --build
```

Ça démarre deux conteneurs : la base PostgreSQL et l'API. Au premier lancement, la base est créée et remplie toute seule avec [src/scripts/SQL/hEvent.sql](src/scripts/SQL/hEvent.sql) (tables + données de démo). Le premier build prend une ou deux minutes.

Pour vérifier que ça marche : http://localhost:3001/api/v1/health doit renvoyer `{"status":"ok", ...}`.

L'API est sur **http://localhost:3001/api/v1**.

Pour tout arrêter : `docker compose down` (la base repart de zéro au prochain lancement).

## 3. Se connecter

Les comptes de test sont dans [login.txt](login.txt). Ils ont tous le mot de passe **`password`** :

| Email | Rôle |
|---|---|
| `user@mail.com` | Utilisateur |
| `orga@mail.com` | Organisateur |
| `admin@mail.com` | Administrateur |

On se connecte avec `POST /api/v1/users/login` et `{"email": "...", "password": "..."}`. La réponse contient un `token`, à mettre dans le header des routes protégées : `Authorization: Bearer <token>`.

## 4. Réinitialiser la base

Pour remettre les données de démo sans relancer Docker (la base doit tourner) :

```bash
npm install
npm run initDB
```

Le script supprime toutes les tables puis relance `hEvent.sql`. Il utilise `DATABASE_URL` du `.env`.

## 5. Tester avec Bruno

La collection est dans [bruno/](bruno/) : 37 requêtes sur 25 routes et 54 tests. Ils s'enchaînent : les tokens et les ids créés par une requête sont réutilisés par les suivantes, donc il faut lancer toute la collection, dans l'ordre.

- **Dans Bruno** : *Open Collection* → dossier `bruno/`, environnement **local**, puis *Run* sur toute la collection.
- **En ligne de commande**, depuis le dossier `bruno/` :

```bash
npx @usebruno/cli run -r --env local
```

L'API doit tourner. On peut relancer la collection plusieurs fois sans réinitialiser la base.

## 6. Documentation Swagger

La doc de toutes les routes est dans [swagger/spec.json](swagger/spec.json). Pour la lire, il suffit de l'importer dans [editor.swagger.io](https://editor.swagger.io) (le bouton **Authorize** permet de coller un token).

Après une modif des commentaires `@swagger`, on la régénère avec :

```bash
npm run genDoc
```

## Lancer l'API sans Docker (pour développer)

On garde juste la base dans Docker :

```bash
docker compose up -d db
npm install
npx prisma generate
npm run dev
```

`npx prisma generate` recrée le client Prisma dans `generated/` (il n'est pas sur git ni dans le zip).

## Si ça ne marche pas

- **`Missing ... variable in .env`** : le `.env` n'est pas à la racine du projet, ou il lui manque une variable.
- **Port 5432 ou 3001 déjà utilisé** : un autre PostgreSQL ou une autre appli tourne sur ce port, il faut l'arrêter.
- **Connexion refusée avec `password`** : le `.env` n'est pas celui fourni dans le zip (autre `PEPPER`).
- **Les tests Bruno échouent dès le début** : l'API n'est pas lancée, ou l'environnement **local** n'est pas sélectionné.
