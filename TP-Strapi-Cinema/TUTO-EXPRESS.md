# Tuto : Express + templates EJS pour afficher mon API Strapi Cinema

**Objectif** : créer un site Express (port 3000) qui récupère les films dans
Strapi (port 1337) et les affiche avec des **templates EJS**, **sans erreur 404
ni 403**.

```
Navigateur  ──►  Express :3000  ──►  Strapi :1337  ──►  base SQLite
                 + templates EJS      (API-Strapi-Cinema)
                 (ce projet)
```

---

## 0. Comprendre les deux erreurs avant de coder

| Code | Signification | Causes typiques avec Strapi 5 |
|------|---------------|-------------------------------|
| **404 Not Found** | « Cette adresse n'existe pas » | • URL au **singulier** (`/api/movie`) au lieu du **pluriel** (`/api/movies`)<br>• oubli du préfixe `/api`<br>• `id` (nombre) au lieu de `documentId` (chaîne) : Strapi 5 n'accepte que `documentId`<br>• film en **brouillon** (Draft) : non publié = invisible<br>• côté Express : route non déclarée, ou déclarée dans le mauvais ordre |
| **403 Forbidden** | « L'adresse existe, mais tu n'as pas le droit » | • rôle **Public** sans permission `find` / `findOne`<br>• pas de jeton (`Authorization: Bearer …`)<br>• jeton **Read-only** utilisé pour créer, modifier ou supprimer |

> Retiens : **404 = mauvaise adresse**, **403 = mauvaise autorisation**.

---

## 1. Préparer Strapi (une seule fois)

```bash
cd ~/dev/API/API-Strapi-Cinema
npm run dev
```

### 1a. Créer un API Token

Admin Strapi → **Settings → API Tokens → Create new API Token**

- Name : `express-tp`
- Token duration : `Unlimited`
- Token type : `Full access` (ou `Custom` en cochant Movie et Actor : find, findOne, create, update, delete)

Copie le jeton **tout de suite** : il ne sera plus affiché ensuite.

### 1b. Publier les films

Content Manager → Movie → chaque film doit être **Published** (pas *Draft*),
sinon l'API répond 404 ou renvoie une liste vide.

---

## 2. Créer le projet

```bash
cd ~/dev/API/TP-Strapi-Cinema
npm init -y
npm install express ejs
mkdir -p views/partials public
```

Dans `package.json`, ajoute `"type": "module"` et le script `dev` :

```json
{
  "name": "tp-strapi-cinema",
  "type": "module",
  "scripts": {
    "dev": "node --watch --env-file=.env server.js"
  }
}
```

(garde les `dependencies` générées par `npm install`)

- `--watch` : redémarre le serveur à chaque sauvegarde
- `--env-file=.env` : charge le fichier `.env` (pas besoin de dotenv)

### `.env`

```env
PORT=3000
STRAPI_URL=http://localhost:1337
STRAPI_TOKEN=colle_ton_token_ici
```

### `.gitignore`

```gitignore
node_modules
.env
```

### Arborescence finale

```
TP-Strapi-Cinema/
├── server.js
├── .env
├── public/
│   └── style.css
└── views/
    ├── partials/
    │   ├── header.ejs
    │   └── footer.ejs
    ├── films.ejs
    ├── film.ejs
    ├── nouveau.ejs
    └── erreur.ejs
```

---

## 3. Premier serveur avec EJS

`server.js` :

```js
import express from 'express';

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');     // les templates sont des fichiers .ejs
app.set('views', './views');       // ...rangés dans le dossier views/
app.use(express.static('public')); // sert les fichiers de public/ (CSS, images)

app.get('/', (req, res) => {
  res.redirect('/films');
});

app.listen(PORT, () => {
  console.log(`Serveur sur http://localhost:${PORT}`);
});
```

**À retenir :**
- `res.render('films', { films })` = « prends `views/films.ejs`, donne-lui la
  variable `films`, et renvoie le HTML obtenu »
- `res.json(...)` renvoie du JSON, `res.render(...)` renvoie une page HTML

---

## 4. La syntaxe EJS en 3 balises

| Balise | Rôle | Exemple |
|--------|------|---------|
| `<%= valeur %>` | affiche une valeur (**échappée**, donc sans risque) | `<%= film.title %>` |
| `<% code %>` | exécute du JS sans rien afficher (boucles, if) | `<% films.forEach(f => { %>` |
| `<%- include(...) %>` | insère un autre template (HTML non échappé) | `<%- include('partials/header') %>` |

> Utilise toujours `<%=` pour les données venant de l'API : `<%-` afficherait le
> HTML tel quel, ce qui ouvre la porte aux failles XSS.

---

## 5. Les templates

### `views/partials/header.ejs`

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title><%= title %> – Cinéma</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <nav>
    <a href="/films">🎬 Films</a>
    <a href="/films/nouveau">➕ Ajouter un film</a>
  </nav>
  <main>
```

### `views/partials/footer.ejs`

```html
  </main>
</body>
</html>
```

### `views/films.ejs`: la liste

```html
<%- include('partials/header') %>

<h1>Films</h1>

<% if (films.length === 0) { %>
  <p>Aucun film publié. Vérifie qu'ils sont bien en <em>Published</em> dans Strapi.</p>
<% } else { %>
  <ul>
    <% films.forEach(film => { %>
      <li>
        <a href="/films/<%= film.documentId %>"><%= film.title %></a>
        (<%= film.releaseDate || 'date inconnue' %>)
      </li>
    <% }) %>
  </ul>
<% } %>

<%- include('partials/footer') %>
```

Note : le lien utilise `film.documentId`, **pas** `film.id` → pas de 404.

### `views/film.ejs`: le détail

```html
<%- include('partials/header') %>

<h1><%= film.title %></h1>
<p><strong>Réalisateur :</strong> <%= film.director %></p>
<p><strong>Sortie :</strong> <%= film.releaseDate %></p>
<p><%= film.description %></p>

<h2>Acteurs</h2>
<ul>
  <% film.actors.forEach(actor => { %>
    <li><%= actor.name %> <%= actor.surname %></li>
  <% }) %>
</ul>

<form method="POST" action="/films/<%= film.documentId %>/supprimer">
  <button>Supprimer ce film</button>
</form>

<%- include('partials/footer') %>
```

### `views/nouveau.ejs`: le formulaire

```html
<%- include('partials/header') %>

<h1>Ajouter un film</h1>

<form method="POST" action="/films">
  <label>Titre <input name="title" required></label>
  <label>Réalisateur <input name="director"></label>
  <label>Date de sortie <input type="date" name="releaseDate"></label>
  <label>Description <textarea name="description"></textarea></label>
  <button>Enregistrer</button>
</form>

<%- include('partials/footer') %>
```

Les attributs `name` doivent avoir **exactement** les noms des champs Strapi
(`title`, `director`, `releaseDate`, `description`), sinon Strapi renvoie 400.

### `views/erreur.ejs`: la page d'erreur (404, 403, 500…)

```html
<%- include('partials/header') %>

<h1>Erreur <%= status %></h1>
<p><%= message %></p>
<p><a href="/films">Retour à la liste</a></p>

<%- include('partials/footer') %>
```

### `public/style.css` (facultatif)

```css
body { font-family: system-ui, sans-serif; max-width: 800px; margin: auto; padding: 1rem; }
nav { display: flex; gap: 1rem; margin-bottom: 2rem; }
label { display: block; margin-bottom: 1rem; }
input, textarea { display: block; width: 100%; }
```

---

## 6. Appeler Strapi depuis Express

Ajoute dans `server.js`, sous `const PORT` :

```js
const STRAPI_URL = process.env.STRAPI_URL;
const STRAPI_TOKEN = process.env.STRAPI_TOKEN;

async function strapi(path, options = {}) {
  const response = await fetch(`${STRAPI_URL}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`, // ← évite le 403
      ...options.headers,
    },
  });

  if (response.status === 204) return null; // DELETE : pas de contenu

  const body = await response.json();

  if (!response.ok) {
    // On garde le vrai code de Strapi (404, 403, 400…)
    const error = new Error(body.error?.message || 'Erreur Strapi');
    error.status = response.status;
    throw error;
  }
  return body;
}
```

- le préfixe `/api` est ajouté **ici, une fois pour toutes** → pas de 404
- le jeton est ajouté **ici** → pas de 403
- `fetch` est intégré à Node, rien à installer

---

## 7. Les routes (pages)

Toujours dans `server.js`, sous la route `/` :

```js
app.use(express.urlencoded({ extended: true })); // lit les données des formulaires HTML

// Liste
app.get('/films', async (req, res) => {
  const result = await strapi('/movies?sort=title');
  res.render('films', { title: 'Films', films: result.data });
});

// Formulaire de création : AVANT /films/:documentId !
app.get('/films/nouveau', (req, res) => {
  res.render('nouveau', { title: 'Nouveau film' });
});

// Détail
app.get('/films/:documentId', async (req, res) => {
  const result = await strapi(`/movies/${req.params.documentId}?populate=actors`);
  res.render('film', { title: result.data.title, film: result.data });
});

// Envoi du formulaire
app.post('/films', async (req, res) => {
  const result = await strapi('/movies', {
    method: 'POST',
    body: JSON.stringify({ data: req.body }), // Strapi exige l'enveloppe { data: … }
  });
  res.redirect(`/films/${result.data.documentId}`);
});

// Suppression (un formulaire HTML ne sait faire que GET et POST)
app.post('/films/:documentId/supprimer', async (req, res) => {
  await strapi(`/movies/${req.params.documentId}`, { method: 'DELETE' });
  res.redirect('/films');
});
```

### ⚠️ Pourquoi l'ordre des routes compte

Express teste les routes **de haut en bas** et prend la première qui correspond.
Si `/films/:documentId` est déclarée avant `/films/nouveau`, alors
`/films/nouveau` est pris pour un film dont le `documentId` vaut `"nouveau"`
→ Strapi répond **404**.

### Après `POST`, on fait un `redirect`

Sans ça, un F5 sur la page renverrait le formulaire et créerait le film deux fois.

> **Express 5** attrape tout seul les erreurs des fonctions `async` et les
> transmet au gestionnaire d'erreurs (étape 8) : pas de `try/catch` à écrire.

---

## 8. Pages 404 et erreurs

À placer **à la fin**, juste avant `app.listen` :

```js
// Aucune route ne correspond
app.use((req, res) => {
  res.status(404).render('erreur', {
    title: 'Page introuvable',
    status: 404,
    message: `La page ${req.originalUrl} n'existe pas.`,
  });
});

// Toutes les erreurs, dont celles renvoyées par Strapi
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).render('erreur', {
    title: 'Erreur',
    status,
    message: err.message,
  });
});
```

Un middleware à **4 paramètres** `(err, req, res, next)` est un gestionnaire
d'erreurs : Express l'appelle dès qu'une route lève une exception.

---

## 9. Tester

```bash
npm run dev
```

| Je visite | Je dois voir |
|-----------|--------------|
| http://localhost:3000 | redirection vers la liste |
| http://localhost:3000/films | la liste des films publiés |
| un clic sur un film | sa fiche avec les acteurs |
| http://localhost:3000/films/nouveau | le formulaire ; à l'envoi, la fiche du nouveau film |
| http://localhost:3000/nimportequoi | **ta** page « Erreur 404 » |
| http://localhost:3000/films/faux-id | « Erreur 404 » renvoyée par Strapi |

---

## 10. J'ai quand même une erreur : liste de vérifications

**404**
1. Strapi tourne-t-il ? (http://localhost:1337/admin)
2. Teste l'URL Strapi **directement** dans un `.http` :
   ```http
   GET http://localhost:1337/api/movies
   Authorization: Bearer ton_token
   ```
   Si elle marche, le problème est côté Express (route, ordre des routes, faute de frappe).
3. Pluriel ? `/api/movies`, pas `/api/movie`.
4. `documentId` et pas `id` ?
5. Le film est-il **Published** ?

**403**
1. `console.log(STRAPI_TOKEN)` affiche `undefined` ? → vérifie `--env-file=.env` et le nom de la variable.
2. Jeton copié en entier, sans espace ni guillemets ?
3. Jeton **Read-only** → la création et la suppression sont refusées.
4. Jeton **Custom** → les bonnes cases sont-elles cochées ?

**Erreur EJS « xxx is not defined »**: tu utilises dans le template une variable
que tu n'as pas passée à `res.render(...)` (souvent `title`).

**400**: un `name` du formulaire ne correspond à aucun champ Strapi.

---

## Pour aller plus loin

- Faire la même chose pour les **acteurs** (`/acteurs`, `populate=movies`)
- Une barre de recherche : `GET /films?q=dark` → `strapi('/movies?filters[title][$containsi]=' + encodeURIComponent(req.query.q))`
- Un formulaire de modification (`/films/:documentId/modifier`) avec `method: 'PUT'`
- Découper les routes dans `routes/films.js` avec `express.Router()`
