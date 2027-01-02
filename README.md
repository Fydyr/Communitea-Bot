<p align="center">
	<img src="./src/assets/img/banniere.svg" alt="communitea-bot-banner" width="800">
</p>
<p align="center">
	<em>Un bot Discord complet pour animer votre communauté tech : anecdotes quotidiennes, quiz persistants, digests de news avec flux RSS personnalisés, progression XP/streaks/rôles et traduction multilingue.</em>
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

- **📚 Anecdotes tech quotidiennes** — envoi programmé selon le fuseau horaire, les heures et les thèmes de chaque serveur, génération via Google Gemini avec fallback Wikipedia, historique paginé, votes par boutons et récapitulatif hebdomadaire (dimanche 20h).
- **🧠 Quiz interactifs persistants** — quiz manuels (`/quiz play`) ou programmés dans un salon dédié (fallback sur les salons d'anecdotes), persistés en base (`ActiveQuiz` + `QuizAnswer`) pour survivre aux redémarrages, options `theme` et `difficulte` (`facile`/`moyen`/`difficile`), blocage des réponses multiples, clôture automatique avec révélation et stats de participation.
- **📰 News tech quotidiennes** — digest de 3 à 5 actualités via une cascade RSS (flux par thème + **flux RSS personnalisés par serveur protégés anti-SSRF**) → recherche web Gemini → génération Gemini, retry automatique toutes les 30 minutes et déduplication sur 7 jours.
- **🏆 Progression XP, séries & rôles automatiques** — gain d'XP adapté à la difficulté, suivi des streaks (`currentStreak`, `bestStreak`), barre de progression visuelle et rang serveur dans `/level`, classements `/leaderboard` et `/quiz-leaderboard`, et attribution automatique de rôles par niveau (`/config level-role`).
- **🌍 Traduction multilingue** — réactions drapeaux (texte et embeds), toggle serveur (`/config translation`) et menu contextuel éphémère **`Traduire`** (compatible `UserInstall`).
- **📖 Aide interactive** — `/help` avec menu déroulant par catégorie, localisé dans les 5 langues (`fr`, `en`, `es`, `de`, `it`).

---

## 👾 Fonctionnalités & commandes

### 📚 Groupe `/anecdote`

| Commande | Description | Permissions |
|---|---|---|
| `/anecdote about <sujet>` | Génère une anecdote sur un sujet précis (`USER_APP`) | Tous |
| `/anecdote setup <channel> [role]` | Configure un salon pour recevoir les anecdotes (vérifie `SendMessages`/`EmbedLinks`) | Admin |
| `/anecdote remove <channel>` | Retire un salon de la configuration des anecdotes | Admin |
| `/anecdote list` | Liste les salons d'anecdotes configurés sur le serveur | Admin |
| `/anecdote stats` | Affiche les statistiques d'envoi (serveur et global) | Admin |
| `/anecdote history` | Affiche l'historique paginé des anecdotes et leurs votes | Admin |
| `/anecdote send` | Envoie immédiatement une anecdote dans les salons configurés | Propriétaire (`OWNER_ID`) |

### 🧠 Groupe `/quiz`

| Commande | Description | Permissions |
|---|---|---|
| `/quiz play [theme] [difficulte]` | Lance un quiz interactif (`facile`, `moyen`, `difficile` ; `USER_APP`) | Tous |
| `/quiz setup <channel> [role]` | Configure un salon dédié aux quiz programmés (vérifie `SendMessages`/`EmbedLinks`) | Admin |
| `/quiz remove <channel>` | Retire un salon dédié de la configuration des quiz | Admin |
| `/quiz list` | Liste les salons dédiés (fallback sur les salons d'anecdotes si vide) | Admin |
| `/quiz hour-add <hour>` | Ajoute une heure d'envoi automatique de quiz (0-23) | Admin |
| `/quiz hour-remove <hour>` | Retire une heure d'envoi automatique de quiz | Admin |

### 📰 Groupe `/news` (Admin)

| Commande | Description |
|---|---|
| `/news setup <channel> [role]` | Configure un salon pour recevoir les news quotidiennes (vérifie `SendMessages`/`EmbedLinks`) |
| `/news remove <channel>` | Retire un salon de la configuration des news |
| `/news list` | Liste les salons de news configurés |
| `/news hour-add <hour>` | Ajoute une heure d'envoi quotidien des news (0-23) |
| `/news hour-remove <hour>` | Retire une heure d'envoi quotidien des news |
| `/news send` | Envoie immédiatement le digest de news |
| `/news feed-add <url> [name]` | Ajoute un flux RSS personnalisé (validation anti-SSRF stricte, max 10 par serveur) |
| `/news feed-remove <url>` | Retire un flux RSS personnalisé |
| `/news feed-list` | Liste les flux RSS personnalisés du serveur |

### ⚙️ Groupe `/config` (Admin)

| Commande | Description |
|---|---|
| `/config schedule` | Affiche le résumé complet de la configuration (heures, fuseau, langue, thèmes, quiz, news, traduction auto) |
| `/config hour-add <hour>` | Ajoute une heure d'envoi des anecdotes (0-23) |
| `/config hour-remove <hour>` | Retire une heure d'envoi des anecdotes |
| `/config timezone <timezone>` | Définit le fuseau horaire IANA (avec autocomplétion, ex. `Europe/Paris`) |
| `/config language <code>` | Définit la langue du bot et des contenus (`fr`, `en`, `es`, `de`, `it`) |
| `/config theme-add <theme>` | Ajoute un thème (`langages`, `entreprises`, `personnalites`, `jeux-video`, `securite`, `hardware`, `web`, `ia`, `histoire`) |
| `/config theme-remove <theme>` | Retire un thème actif |
| `/config translation <enabled>` | Active ou désactive la traduction automatique par réaction drapeau |
| `/config level-role add <level> <role>` | Associe un rôle Discord automatique à un niveau (1-100) |
| `/config level-role remove <level>` | Retire le rôle automatique d'un niveau |
| `/config level-role list` | Liste les rôles automatiques configurés |

Par défaut (sans configuration) : anecdotes à **8h** et **20h**, fuseau **`Europe/Paris`**, langue **`fr`**, tous les thèmes, traduction par drapeau **activée**.

### 🏆 Progression, traduction & utilitaires

| Commande / Interaction | Description | Permissions |
|---|---|---|
| `/level [membre]` | Niveau, XP, barre de progression visuelle, rang serveur, stats quiz et séries (actuelle / record) | Tous |
| `/leaderboard` | Classement XP du serveur | Tous |
| `/quiz-leaderboard` | Classement des bonnes réponses au quiz | Tous |
| `/help` | Aide interactive avec menu déroulant par catégorie (`USER_APP`) | Tous |
| `/ping` | Vérifie la latence du bot et de l'API Discord | Tous |
| Menu contextuel **`Traduire`** | Traduit le message ou l'embed ciblé en **éphémère** (`USER_APP`) | Tous |
| Réaction drapeau | Traduit automatiquement un message texte ou un embed (si activé) | Tous |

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
│   │   ├── ConfigController.ts
│   │   ├── HelpController.ts
│   │   ├── LevelController.ts
│   │   ├── NewsController.ts
│   │   ├── PingController.ts
│   │   ├── QuizController.ts
│   │   └── controllerUtils.ts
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
│       ├── GuildNewsFeedService.ts
│       ├── GuildSettingsService.ts
│       ├── LevelRoleService.ts
│       ├── LevelService.ts
│       ├── LoggerService.ts
│       ├── NewsService.ts
│       ├── NewsSourceService.ts
│       ├── QuizService.ts
│       ├── TranslationService.ts
│       ├── channelUtils.ts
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
│       ├── translationText.ts
│       └── urlSafety.ts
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
- Gérer les rôles *(pour `/config level-role`)*
- Utiliser les commandes d'application (slash & menus contextuels)

### Sécurité des flux RSS personnalisés (anti-SSRF)

Avant tout ajout (`/news feed-add`) et avant chaque requête ou redirection HTTP (`maxRedirects: 0`, jusqu'à 3 sauts), l'URL est validée par `urlSafety.ts` :
- Protocoles `http` / `https` uniquement, sans identifiants embarqués.
- Blocage des hostnames locaux/internes (`localhost`, `*.local`, `*.internal`, `metadata.google.internal`).
- Résolution DNS et blocage de toute IP loopback, privée, link-local, metadata cloud, multicast ou réservée (IPv4 et IPv6, y compris `::ffff:0:0/96`).
- Timeout de 8 s et taille maximale de réponse de 2 Mio.

### 🧪 Tests

Le projet utilise [Vitest](https://vitest.dev/) avec deux projets de tests :

- **unit** : logique pure sans I/O (`tests/unit/`), structure des commandes discordx et contrôleurs mockés (`tests/controllers/`).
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

### Implémenté (Lots 1, 2 et 3)

- [X] **Lot 1** : Autocomplétion `/timezone`, traduction sur embeds + toggle serveur + menu contextuel éphémère `Traduire`, plafond `MAX_PROMPT_HISTORY = 150` sur Gemini, retrait `gemini-1.5-flash`, arrêt propre `SIGINT`/`SIGTERM`, nettoyage du code mort et parité i18n 5 locales.
- [X] **Lot 2** : Persistance des quiz en base (`ActiveQuiz`/`QuizAnswer`), clôture automatique avec stats, salon dédié `QuizChannel`, options `theme`/`difficulte` sur `/quiz`, vérification des permissions salon, nettoyage auto sur erreur `10003` et purge DB quotidienne.
- [X] **Lot 3** : Refonte des commandes en `@SlashGroup` (`/anecdote`, `/quiz`, `/news`, `/config`) et découpage des contrôleurs, `/help` interactif multilingue, rôles automatiques par niveau (`/config level-role`), séries (streaks) et barre de progression/rang dans `/level`, flux RSS personnalisés par serveur avec protection anti-SSRF.
- [X] Base PostgreSQL via Prisma + migrations SQL, tests unitaires/contrôleurs/intégration (Vitest + Testcontainers) et déploiement Docker.

---

## 🔰 Contribution

1. Forkez le dépôt
2. Créez une branche dédiée (`git checkout -b feat/ma-fonctionnalite`)
3. Vérifiez `npm run build`, `npm run test:unit` et `npm run test:integration`
4. Ouvrez une Pull Request

---

## 🎗 Licence

Ce projet est sous licence **ISC**. Voir [`package.json`](./package.json).
