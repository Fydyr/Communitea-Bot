<p align="center">
	<img src="./src/assets/img/banniere.svg" alt="communitea-bot-banner" width="800">
</p>
<p align="center">
	<em>Un bot Discord complet pour animer votre communauté tech : anecdotes quotidiennes, quiz interactifs, digests de news, progression XP et traduction multilingue.</em>
</p>
<p align="center">
	<img src="https://img.shields.io/github/license/Fydyr/communitea-bot?style=plastic&logo=opensourceinitiative&logoColor=white&color=0080ff" alt="license">
	<img src="https://img.shields.io/github/last-commit/Fydyr/communitea-bot?style=plastic&logo=git&logoColor=white&color=0080ff" alt="last-commit">
	<img src="https://img.shields.io/github/languages/top/Fydyr/communitea-bot?style=plastic&color=0080ff" alt="repo-top-language">
	<img src="https://img.shields.io/github/languages/count/Fydyr/communitea-bot?style=plastic&color=0080ff" alt="repo-language-count">
</p>
<p align="center">Built with the tools and technologies:</p>
<p align="center">
	<img src="https://img.shields.io/badge/TypeScript-3178C6.svg?style=plastic&logo=TypeScript&logoColor=white" alt="TypeScript">
	<img src="https://img.shields.io/badge/Discord.js-5865F2.svg?style=plastic&logo=Discord&logoColor=white" alt="Discord.js">
	<img src="https://img.shields.io/badge/discordx-5865F2.svg?style=plastic&logo=Discord&logoColor=white" alt="discordx">
	<img src="https://img.shields.io/badge/PostgreSQL-4169E1.svg?style=plastic&logo=PostgreSQL&logoColor=white" alt="PostgreSQL">
	<img src="https://img.shields.io/badge/Prisma-2D3748.svg?style=plastic&logo=Prisma&logoColor=white" alt="Prisma">
	<img src="https://img.shields.io/badge/Google%20Gemini-8E75B2.svg?style=plastic&logo=Google&logoColor=white" alt="Google Gemini">
	<img src="https://img.shields.io/badge/Vitest-6E9F18.svg?style=plastic&logo=Vitest&logoColor=white" alt="Vitest">
	<img src="https://img.shields.io/badge/Docker-2496ED.svg?style=plastic&logo=Docker&logoColor=white" alt="Docker">
</p>
<br>

## 🔗 Liens rapides

- [📍 Présentation](#-présentation)
- [👾 Fonctionnalités & commandes](#-fonctionnalités--commandes)
- [📁 Structure du projet](#-structure-du-projet)
- [🚀 Démarrage](#-démarrage)
  - [⚙️ Variables d'environnement](#️-variables-denvironnement)
  - [🧪 Tests](#-tests)
- [📌 Feuille de route](#-feuille-de-route)
- [🔰 Contribution](#-contribution)
- [🎗 Licence](#-licence)

---

## 📍 Présentation

Communitea-Bot est un bot Discord développé en TypeScript (`discord.js` v14, `discordx`, Prisma/PostgreSQL). Il propose :

- **📚 Anecdotes tech quotidiennes** — envoi programmé selon le fuseau horaire, les heures et les thèmes de chaque serveur, génération via Google Gemini avec fallback Wikipedia, historique, votes par boutons et récapitulatif hebdomadaire (dimanche 20h).
- **🧠 Quiz interactifs** — quiz manuels (`/quiz`) ou programmés, mémoire anti-répétition par serveur, boutons de réponse et feedback explicatif.
- **📰 News tech quotidiennes** — digest de 3 à 5 actualités via une cascade RSS → recherche web Gemini → génération Gemini, retry automatique toutes les 30 minutes et déduplication sur 7 jours.
- **🏆 Progression XP & classements** — gain d'XP sur les votes et quiz, calcul de niveaux, `/level`, `/leaderboard` et `/quiz-leaderboard`.
- **🌍 Traduction multilingue** — réactions drapeaux (messages texte et embeds), toggle par serveur (`/translation`) et menu contextuel éphémère **`Traduire`** (compatible `UserInstall`).
- **🗣️ i18n complète** — interface et contenus générés en 5 langues : `fr`, `en`, `es`, `de`, `it`.

---

## 👾 Fonctionnalités & commandes

### 📚 Anecdotes

| Commande | Description | Permissions |
|---|---|---|
| `/setup <channel> [role]` | Configure un salon pour recevoir les anecdotes (mention de rôle optionnelle) | Admin |
| `/remove <channel>` | Retire un salon de la configuration des anecdotes | Admin |
| `/list` | Liste les salons d'anecdotes configurés sur le serveur | Admin |
| `/stats` | Affiche les statistiques d'envoi (serveur et global) | Admin |
| `/anecdote-history` | Affiche l'historique paginé des anecdotes envoyées et leurs votes | Admin |
| `/send-anecdote` | Envoie immédiatement une anecdote dans les salons configurés | Propriétaire (`OWNER_ID`) |
| `/anecdote-about <sujet>` | Génère une anecdote sur un sujet précis (`USER_APP`) | Tous |

### 🧠 Quiz

| Commande | Description | Permissions |
|---|---|---|
| `/quiz` | Lance un quiz tech interactif (`USER_APP`) | Tous |
| `/quiz-hour-add <hour>` | Ajoute une heure d'envoi automatique de quiz (0-23) | Admin |
| `/quiz-hour-remove <hour>` | Retire une heure d'envoi automatique de quiz | Admin |

### 📰 News tech

| Commande | Description | Permissions |
|---|---|---|
| `/news-setup <channel> [role]` | Configure un salon pour recevoir les news quotidiennes | Admin |
| `/news-remove <channel>` | Retire un salon de la configuration des news | Admin |
| `/news-list` | Liste les salons de news configurés | Admin |
| `/newshour-add <hour>` | Ajoute une heure d'envoi quotidien des news (0-23) | Admin |
| `/newshour-remove <hour>` | Retire une heure d'envoi quotidien des news | Admin |
| `/news` | Envoie immédiatement le digest de news | Admin |

En cas d'indisponibilité de toutes les sources, l'envoi est retenté 30 minutes plus tard (jusqu'à 3 tentatives par créneau). Une même URL n'est pas republiée sur un même serveur pendant 7 jours.

### 🏆 Progression & classements

| Commande | Description | Permissions |
|---|---|---|
| `/level [membre]` | Affiche le niveau, l'XP et le score quiz d'un membre | Tous |
| `/leaderboard` | Classement XP du serveur | Tous |
| `/quiz-leaderboard` | Classement des bonnes réponses au quiz | Tous |

### 🌍 Traduction

| Fonctionnalité | Description | Permissions |
|---|---|---|
| Réaction drapeau | Traduit automatiquement un message texte ou un embed (anecdote, quiz, news) | Tous (si activé) |
| Menu contextuel **`Traduire`** | Traduit le message ou l'embed ciblé en **éphémère** dans la langue du serveur (ou la locale utilisateur hors serveur) (`USER_APP`) | Tous |
| `/translation <enabled>` | Active ou désactive la traduction automatique par réaction drapeau sur le serveur | Admin |

### ⚙️ Configuration par serveur

| Commande | Description | Permissions |
|---|---|---|
| `/hour-add <hour>` | Ajoute une heure d'envoi des anecdotes (0-23) | Admin |
| `/hour-remove <hour>` | Retire une heure d'envoi des anecdotes | Admin |
| `/timezone <timezone>` | Définit le fuseau horaire IANA (avec autocomplétion, ex. `Europe/Paris`) | Admin |
| `/language <code>` | Définit la langue du bot et des contenus (`fr`, `en`, `es`, `de`, `it`) | Admin |
| `/theme-add <theme>` | Ajoute un thème (`langages`, `entreprises`, `personnalites`, `jeux-video`, `securite`, `hardware`, `web`, `ia`, `histoire`) | Admin |
| `/theme-remove <theme>` | Retire un thème actif | Admin |
| `/schedule` | Affiche le résumé complet de la configuration (heures, fuseau, langue, thèmes, quiz, news, traduction auto) | Admin |

Par défaut (sans configuration) : anecdotes à **8h** et **20h**, fuseau **`Europe/Paris`**, langue **`fr`**, tous les thèmes, traduction par drapeau **activée**.

### 🔧 Utilitaire

| Commande | Description |
|---|---|
| `/ping` | Vérifie la latence du bot et de l'API Discord |

---

## 📁 Structure du projet

```text
communitea-bot/
├── Dockerfile
├── docker-compose.yml
├── deploy.sh
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── scripts/
│   ├── migrate-deploy.js
│   └── prisma-env.js
├── src/
│   ├── index.ts
│   ├── config/
│   │   └── index.ts
│   ├── controllers/
│   │   ├── AnecdoteController.ts
│   │   ├── NewsController.ts
│   │   └── PingController.ts
│   ├── i18n/
│   │   ├── index.ts
│   │   └── locales/ (fr, en, es, de, it)
│   ├── lib/
│   │   └── prisma.ts
│   ├── listeners/
│   │   └── reactions.ts
│   └── services/
│       ├── AnecdoteService.ts
│       ├── GeminiService.ts
│       ├── GuildSettingsService.ts
│       ├── LevelService.ts
│       ├── LoggerService.ts
│       ├── NewsService.ts
│       ├── NewsSourceService.ts
│       ├── QuizService.ts
│       ├── TranslationService.ts
│       ├── flagLanguages.ts
│       ├── jsonRepair.ts
│       ├── newsEmbed.ts
│       ├── newsFeeds.ts
│       ├── newsSchedule.ts
│       ├── newsSelection.ts
│       ├── newsTypes.ts
│       ├── quizUtils.ts
│       ├── rssParser.ts
│       ├── techTopics.ts
│       ├── timezoneUtils.ts
│       └── translationText.ts
└── tests/
    ├── controllers/
    ├── helpers/
    ├── integration/
    └── unit/
```

---

## 🚀 Démarrage

### Prérequis

- **Node.js** 18+
- **npm**
- **PostgreSQL** (ou Docker)
- **Token Discord** ([Discord Developer Portal](https://discord.com/developers/applications))
- **Clé API Gemini** (recommandé — [Google AI Studio](https://aistudio.google.com/app/apikey))

### ⚙️ Variables d'environnement

Copiez `.env.example` vers `.env` et renseignez les valeurs :

```env
# Docker (optionnel, pour le déploiement)
NAME=discord-bot

# Discord
DISCORD_TOKEN=votre_token_discord_bot
OWNER_ID=votre_user_id_discord
STATUS_CHANNEL_ID=id_channel_status

# Logs Discord via webhook (optionnel)
LOG_WEBHOOK_URL=https://discord.com/api/webhooks/...

# API IA
GEMINI_API_KEY=votre_cle_api_gemini

# Base de données PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=discord_bot
DB_USER=votre_utilisateur_db
DB_PASSWORD=votre_mot_de_passe_db
```

### Installation & lancement

```bash
npm ci
npm run prisma:migrate:prod   # ou npm run prisma:migrate en dev
npm run build
npm start
```

En développement :

```bash
npm run dev
```

Avec Docker :

```bash
docker-compose up -d
# ou
./deploy.sh
```

### Permissions Discord requises

- Voir les salons / Lire l'historique des messages
- Envoyer des messages
- Intégrer des liens (embeds)
- Ajouter des réactions
- Utiliser les commandes d'application (slash & menus contextuels)

### 🧪 Tests

Le projet utilise [Vitest](https://vitest.dev/) avec deux projets de tests :

- **unit** : logique pure sans I/O (`tests/unit/`) et contrôleurs mockés (`tests/controllers/`).
- **integration** : services Prisma exécutés contre un PostgreSQL jetable via [Testcontainers](https://testcontainers.com/) (Docker requis).

```bash
npm run build              # génère Prisma et compile TypeScript
npm run test:unit          # tests unitaires et contrôleurs (sans Docker)
npm run test:integration   # tests d'intégration PostgreSQL (Docker requis)
npm test                   # suite complète
npm run test:watch         # mode watch
npm run test:coverage      # rapport de couverture
```

---

## 📌 Feuille de route

### Implémenté

- [X] Anecdotes quotidiennes IA (Gemini) + fallback Wikipedia + votes + récap hebdomadaire
- [X] Quiz interactifs (manuels et programmés) avec mémoire anti-répétition
- [X] News tech quotidiennes (cascade RSS → Gemini Search → Gemini, retry 30 min, anti-doublon 7 jours)
- [X] Progression XP, niveaux et classements serveur (`/level`, `/leaderboard`, `/quiz-leaderboard`)
- [X] Traduction multilingue (drapeaux texte/embeds, toggle serveur `/translation`, menu contextuel éphémère `Traduire`)
- [X] Autocomplétion sur `/timezone`
- [X] Support multi-serveurs et i18n complète (`fr`, `en`, `es`, `de`, `it`)
- [X] Plafond sur l'historique injecté dans les prompts Gemini (`MAX_PROMPT_HISTORY = 150`)
- [X] Arrêt propre (`SIGINT` / `SIGTERM` : tâches cron, client Discord, Prisma)
- [X] Base PostgreSQL via Prisma + migrations SQL
- [X] Tests unitaires, contrôleurs et d'intégration (Vitest + Testcontainers) + CI GitHub Actions
- [X] Déploiement Docker

### À venir

- [ ] **Lot 2** : Persistance des quiz en base (`ActiveQuiz` / `QuizAnswer`), salon dédié aux quiz, options `theme`/`difficulte` sur `/quiz`, vérification permissions & purge DB
- [ ] **Lot 3** : Refonte des commandes en `@SlashGroup`, `/help` interactif, rôles automatiques par niveau, streaks & barre de progression, flux RSS personnalisés par serveur

---

## 🔰 Contribution

1. Forkez le dépôt
2. Créez une branche dédiée (`git checkout -b feat/ma-fonctionnalite`)
3. Vérifiez `npm run build`, `npm run test:unit` et `npm run test:integration`
4. Ouvrez une Pull Request

---

## 🎗 Licence

Ce projet est sous licence **ISC**. Voir [`package.json`](./package.json).
