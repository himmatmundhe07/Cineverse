<div align="center">
  <img src="./mobile/assets/cineverse_rainbow_logo_transparent_8k.png" alt="Cineverse Logo" width="420" />

  <h3>Discover · Rate · Connect</h3>
  <p>
    <strong>A full-stack movie, web series, and anime discovery &amp; social tracking platform</strong> engineered with React Native (Expo SDK 58), Node.js, Express, MongoDB Atlas, and TMDB — tuned for real-world Indian &amp; global cinema, streaming spotlights, spoiler-safe reviews, and budget Android performance.
  </p>

  <p>
    <a href="#-download-android-app"><img src="https://img.shields.io/badge/Download-Android%20APK-8B5CF6?style=for-the-badge&logo=android&logoColor=white" alt="Download APK" /></a>
    <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
    <img src="https://img.shields.io/badge/React%20Native-0.88.1-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Node.js-Express%204-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js Express" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB Atlas" />
    <img src="https://img.shields.io/badge/Email-Resend%20HTTPS-000000?style=for-the-badge&logo=resend&logoColor=white" alt="Resend HTTPS Email" />
  </p>

  <p>
    <a href="#-download-android-app">📱 Download APK</a> •
    <a href="#-app-screenshots">📸 Screenshots</a> •
    <a href="#-what-cineverse-solves">🧩 What It Solves</a> •
    <a href="#-core-features">🚀 Features</a> •
    <a href="#-engineering--architecture">⚙️ Architecture</a> •
    <a href="#-security-model">🔐 Security</a> •
    <a href="#-local-setup--build">🛠️ Setup</a>
  </p>
</div>

---

## 📱 Download Android App

<table>
  <tr>
    <td width="110" align="center">
      <img src="./mobile/assets/Cineverse%20Rainbow%20Beam%20Icon.png" alt="Cineverse App Icon" width="88" />
    </td>
    <td>
      <strong>Cineverse v1.0.0 — Android APK (Preview / Production Backend)</strong><br />
      <sub>Pre-configured with production HTTPS backend (<code>https://cineverse-eu3r.onrender.com/api</code>) &amp; verified email OTPs (<code>cineverseapp.cv</code>).</sub>
      <br /><br />
      👉 <a href="https://drive.google.com/file/d/1aH2XQJFUTXsJlBAHQdUKMlbJ6DGRlzWZ/view?usp=sharing"><strong>Download Cineverse APK from Google Drive</strong></a>
    </td>
  </tr>
</table>

<details>
<summary><strong>📲 How to install the APK on Android</strong></summary>

1. Download the `.apk` file from the Google Drive link above onto your Android phone.
2. Open the downloaded file and allow **Install unknown apps** for your browser or file manager if prompted.
3. Launch **Cineverse**, create an account (OTP delivered from `Cineverse <noreply@cineverseapp.cv>`), and start tracking titles.

</details>

---

## 🎯 What Cineverse Is

**Cineverse** is a mobile-first entertainment companion built to answer three daily questions for cinema lovers:
1. **What's worth watching right now** across theaters and Indian/global streaming platforms?
2. **When is an upcoming movie or show actually releasing** (theatrical vs. OTT drop)?
3. **What does the community really think** — with spoiler-masked reviews, verdict gauges, and friends' watchlists instead of noisy spam?

Unlike static catalog clones, Cineverse connects a **React Native (Expo Router)** mobile client with a **Node.js / MongoDB Atlas** backend featuring algorithmic community buzz scoring, two-layer caching, background release-notification crons, and responsive phone/tablet/desktop layouts.

---

## 📸 App Screenshots

<table>
  <tr>
    <td align="center" width="33%">
      <strong>Home — Most Interested &amp; Talk Of The Town</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.00%20PM.jpeg" alt="Home Dashboard Most Interested and Talk Of The Town" width="220" /><br />
      <sub>Live community hype rails &amp; curated carousel</sub>
    </td>
    <td align="center" width="33%">
      <strong>Home — Editor's Pick Of The Week</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.03%20PM.jpeg" alt="Home Dashboard Editor's Pick Of The Week" width="220" /><br />
      <sub>Editorial spotlight with quick save action</sub>
    </td>
    <td align="center" width="33%">
      <strong>Home — OTT Platform Spotlights</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.03%20PM%20(1).jpeg" alt="Home Dashboard OTT Spotlights" width="220" /><br />
      <sub>JioHotstar, Prime Video &amp; Crunchyroll rails</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <strong>Global Multi-Entity Search</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.04%20PM.jpeg" alt="Global Multi-Entity Search" width="220" /><br />
      <sub>Search across Content, Collections, Cast &amp; Users</sub>
    </td>
    <td align="center" width="33%">
      <strong>Browse By Discovery Hub</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.05%20PM%20(2).jpeg" alt="Browse By Discovery Hub" width="220" /><br />
      <sub>Rankings, Genres, Anime, Franchises &amp; Activity</sub>
    </td>
    <td align="center" width="33%">
      <strong>Release Calendar</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.05%20PM.jpeg" alt="Release Calendar" width="220" /><br />
      <sub>Released, Today &amp; Upcoming in Theatres or OTT</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <strong>Cast Profile — Robert Downey Jr.</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.04%20PM%20(1).jpeg" alt="Person Profile Robert Downey Jr." width="220" /><br />
      <sub>Biography, social links &amp; Known For filmography</sub>
    </td>
    <td align="center" width="33%">
      <strong>Creator Profile — S. S. Rajamouli</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.04%20PM%20(2).jpeg" alt="Person Profile S. S. Rajamouli" width="220" /><br />
      <sub>Director metadata, links &amp; credits explorer</sub>
    </td>
    <td align="center" width="33%">
      <strong>My Account &amp; Profile</strong><br />
      <img src="./mobile/assets/WhatsApp%20Image%202026-12-11%20at%205.18.05%20PM%20(1).jpeg" alt="My Account and Profile" width="220" /><br />
      <sub>Unified header, stats, favorite genres &amp; watchlist</sub>
    </td>
  </tr>
</table>

---

## 🧩 What Problems It Solves

### 1. Fragmented Release & Streaming Discovery
Movie fans bounce between TMDB/IMDb, streaming apps, and ticketing portals to check where a title is playing or when it drops. Cineverse brings theatrical dates, multi-season TV schedules, **BookMyShow / District** booking links, and weekly Indian OTT spotlights (**Netflix, JioHotstar, Prime Video, Crunchyroll, Sony LIV**) into one clean interface.

### 2. Cold-Start Waterfalls on Free-Tier Cloud Hosting
Free Render instances (`512 MB` RAM) spin down after inactivity, meaning a naive multi-request mobile launch fails with `15s` timeouts or overwhelms memory.
- **How Cineverse solves it:**
  - **Smart Early-Exit Splash + 0ms Wake-Up:** [app/_layout.tsx](mobile/app/_layout.tsx) fires an immediate `55s`-timeout `GET /api/health` wake-up call while reading any cached `AsyncStorage` home snapshot (`getCachedHomeSnapshot`), dismissing the splash after a `1.8s` branding window once ready (capped at `7.5s`).
  - **Single Aggregated Home Endpoint:** `GET /api/discover/home` batches *Most Interested*, *Talk of the Town*, *Editor's Pick*, *Weekly OTT Spotlights*, and unread notification counts in parallel (`Promise.allSettled`), trims payloads to slim card fields, applies built-in `zlib` gzip compression (`> 1 KB`), and returns SHA-1 **`ETag` (`304 Not Modified`)** when nothing changed.

```mermaid
flowchart LR
    A["App Cold Launch"] --> B["Read AsyncStorage Snapshot"]
    A --> C["GET /api/health (55s timeout)"]
    B --> D{"Smart Early-Exit Splash<br/>(min 1.8s, max 7.5s)"}
    C --> D
    D --> E["GET /api/discover/home?v=ETag"]
    E --> F{"ETag Match?"}
    F -- "Yes" --> G["304 Not Modified (0 KB payload)"]
    F -- "No" --> H["NodeCache (maxKeys: 400)<br/>+ MongoDB TTL Cache"]
    H --> I["TMDB API v3/v4 (on cache miss)"]
    H --> J["Gzipped Slim JSON -> AsyncStorage"]
```

### 3. Blocked Outbound SMTP Ports on Cloud Hosts
Render's free tier blocks outbound SMTP ports (`25`, `465`, `587`), causing `nodemailer` Gmail connections to hang or time out.
- **How Cineverse solves it:** [emailService.js](server/src/services/emailService.js) delivers styled HTML **Signup OTP**, **Password Reset**, and **Welcome** emails over HTTPS (`443`) using **Resend** (with **Brevo** fallback) from a custom DNS-verified domain (`Cineverse <noreply@cineverseapp.cv>`), keeping `nodemailer` strictly as a local development fallback.

### 4. Low-End Android Stutter vs. High-DPI Image Clarity
Decoding `1080p` splash videos and oversized images crashes or stutters 2–3 GB Android phones, while tiny `w185` thumbnails look blurry on modern displays.
- **How Cineverse solves it:** [deviceTier.ts](mobile/src/utils/deviceTier.ts) computes `DEVICE_PROFILE` once via `expo-device`:

| Capability | Low-End Android (`<= 3.5 GB` RAM or `<= 2019`) | Standard / Flagship Devices |
| --- | --- | --- |
| **List Poster Size** | `w342` | `w500` |
| **Detail Poster Size** | `w500` | `w780` |
| **Backdrop Size** | `w780` | `w1280` |
| **Splash Reveal** | Static dark logo reveal (`1200ms`, zero video decoder RAM spike) | `1080p` MP4 reveal video |
| **FlatList Window / Fade** | `windowSize={3}` / `0ms` instant paint | `windowSize={5}` / `150ms` smooth fade |

### 5. Tablet & Desktop Layout Breakage
Static `Dimensions.get('window')` calculations break when windows resize or open on tablets/desktops.
- **How Cineverse solves it:** [responsive.ts](mobile/src/utils/responsive.ts) uses live `useWindowDimensions()` hooks to adapt column grids (`2` phone / `3` tablet / `4` desktop), scale Collection cards (`1` / `2` / `3` columns), center all screens within `1140px`, and dynamically adjust the Movie/TV hero backdrop and overlapping poster proportions.

---

## 📺 Streaming & Ticketing Integrations

<div align="center">
  <table>
    <tr>
      <td align="center" width="120"><img src="./mobile/assets/Netfix.png" width="36" alt="Netflix" /><br /><sub><strong>Netflix</strong><br />Provider #8</sub></td>
      <td align="center" width="120"><img src="./mobile/assets/JioHotstar.png" width="36" alt="JioHotstar" /><br /><sub><strong>JioHotstar</strong><br />Provider #2336</sub></td>
      <td align="center" width="120"><img src="./mobile/assets/Prime%20video.png" width="36" alt="Prime Video" /><br /><sub><strong>Prime Video</strong><br />Provider #119</sub></td>
      <td align="center" width="120"><img src="./mobile/assets/Crunchyroll.png" width="36" alt="Crunchyroll" /><br /><sub><strong>Crunchyroll</strong><br />Provider #283</sub></td>
      <td align="center" width="120"><img src="./mobile/assets/Sony%20Liv.png" width="36" alt="Sony LIV" /><br /><sub><strong>Sony LIV</strong><br />Provider #237</sub></td>
      <td align="center" width="120"><img src="./mobile/assets/bookmyshow.png" width="36" alt="BookMyShow" /><br /><sub><strong>BookMyShow</strong><br />Ticketing</sub></td>
      <td align="center" width="120"><img src="./mobile/assets/district.png" width="36" alt="District" /><br /><sub><strong>District</strong><br />Ticketing</sub></td>
    </tr>
  </table>
</div>

---

## 🚀 Core Features

- **🔥 Discover Dashboard & Algorithmic Feeds:**
  - *Most Interested* upcoming hype tracker (`This Week`, `This Month`, `This Quarter`, `This Year`, `All Time`).
  - *Talk Of The Town* weighted buzz ranking updated automatically every 6 hours.
  - *Editor's Pick Of The Week* and deduplicated *Weekly OTT Spotlights* (ensuring titles don't repeat across platforms in the same week via `OttFeaturedHistory`).
- **🔎 Browse Directories & Multi-Entity Search:**
  - Dedicated screens for `Top 100`, `Monthly Ranking`, `Following Activity`, Categories, Genres, Countries, Languages, Franchises, and multi-filter bottom sheet.
  - Unified Global Search across **Movies/Shows/Anime**, **Collections**, **People**, and **Users**.
- **🎬 Deep Media, TV Seasons & Community Verdicts:**
  - Hero backdrop, official trailer playback, interactive cast & crew carousels, full TV season/episode explorer, and Indian theater ticketing links.
  - Custom SVG **Community Sentiment Gauge** aggregating user verdicts (*Skip It*, *Timepass*, *Go For It*, *Perfection*), plus spoiler-masked reviews, optimistic like/unlike toggles, and comment threads.
- **📅 Release Calendar & Synchronized Library:**
  - Chronological *Released*, *Today*, and *Upcoming* schedule with *In Theatres* / *On OTT* filters and month/year picker.
  - Bi-directional state sync via `UserActivityContext` across **Custom Collections** (public/private + saved), **Watch Later** (with `ASAP` / `Weekend` / `Someday` priorities), and **Watch History**.
- **👤 Profiles, Contributions & Release Alerts:**
  - User profile stats, followers/following lists, interactive **Review Calendar** heatmap, metadata **Contributions** tracker, and 6-hour release-alert cron notifications (`notifications.tsx` & `notification-settings.tsx`).

---

## 🛠️ Tech Stack

| Layer | Technologies |
| --- | --- |
| **Mobile App** | React Native `0.88.1`, Expo SDK `~58.0.26`, React `19.3.0`, TypeScript `~6.0.3`, Expo Router `~58.0.32` |
| **UI & Media** | `expo-image` (`memory-disk` caching), `expo-video`, `expo-linear-gradient`, `expo-splash-screen`, `react-native-svg`, `@expo/vector-icons`, `@expo-google-fonts/inter`, unified `AppHeader`, layout-matched animated skeletons |
| **Client State & Storage** | Custom `fetch` + `AbortController` `ApiClient` (GET deduplication, `ETag` / `304`, configurable `timeoutMs`), `AuthContext`, `UserActivityContext`, `expo-secure-store`, `AsyncStorage`, `expo-device`, `expo-notifications` |
| **Backend API** | Node.js `24` (ESM), Express `^4.21.2`, MongoDB Atlas + Mongoose `^8.9.5` (13 models) |
| **Caching & Jobs** | `node-cache` (`maxKeys: 400`, `checkperiod: 120`), MongoDB TTL cache schemas, built-in `zlib` gzip, `node-cron` (6h notification & Talk of the Town schedulers) |
| **Email & APIs** | Resend HTTPS REST API (`cineverseapp.cv`) + Brevo fallback + `nodemailer` dev fallback, TMDB API v3/v4 |
| **Deployment & Builds** | Render Web Service (`cineverse-eu3r.onrender.com`), EAS Build (`--profile preview` APK & `--profile production` AAB) |

---

## 🔐 Security Model

- **Authenticated Data API:** All `/api/discover/*`, `/api/movies/*`, `/api/social/*`, `/api/notifications/*`, and `/api/auth/stats` routes require a valid JWT (`protect` middleware with `tokenVersion` session revocation).
- **Direct Browser Navigation Guard:** Blocks top-level browser address-bar scraping (`Sec-Fetch-Mode: navigate` → `403`) on API endpoints while allowing `/`, `/api/health`, mobile `fetch`, and allowed browser CORS calls.
- **Transport & Payload Hardening:** `app.set('trust proxy', 1)` for accurate client IPs behind Render, `helmet`, `ALLOWED_ORIGINS` CORS whitelist for browser clients, `100kb` JSON/urlencoded limits, and recursive NoSQL injection sanitizer stripping keys starting with `$` or containing `.`.
- **Rate Limiting:** Auth brute-force & OTP limiters (`15 req / 15m`, `10 verify / 10m`, `5 resend / 15m`), catalog/discover read limiter (`120 req / min`), and social write limiter (`30 writes / 10m`).

---

## ⚙️ Engineering & Architecture

<details>
<summary><strong>📁 Expand Complete Project Structure &amp; Data Models</strong></summary>

```text
Moctale_lite/
├── mobile/
│   ├── app/
│   │   ├── (auth)/              # login, signup (6-digit OTP), forgot-password
│   │   ├── (tabs)/              # Discover (index), Calendar, Lounge, Library, Profile
│   │   ├── browse/              # [category], top-100, monthly-ranking, following-activity
│   │   ├── collection/[id].tsx  # Collection details & multi-column grid
│   │   ├── media/[id].tsx       # Movie/TV hero, trailer, seasons, sentiment gauge & reviews
│   │   ├── person/[id].tsx      # Person bio, Known For & filmography
│   │   ├── review/[id].tsx      # Review thread, optimistic like toggle & comments
│   │   ├── user/[id].tsx        # Public user profile & follow toggle
│   │   ├── notifications.tsx    # Notification center & notification-settings.tsx
│   │   ├── search.tsx           # Global multi-category search
│   │   └── _layout.tsx          # Cold-start /api/health ping + early-exit splash shell
│   ├── assets/                  # Adaptive & legacy icons, 1080p intro MP4, OTT & booking logos
│   ├── src/
│   │   ├── api/client.ts        # Fetch ApiClient (JWT, ETag/304, GET dedupe, timeouts)
│   │   ├── components/          # account, common, discovery, home, skeletons, splash, ui
│   │   ├── constants/           # Colors, typography, layout & discovery filter definitions
│   │   ├── context/             # AuthContext & UserActivityContext
│   │   ├── services/            # homeDashboard, homeSpotlight, mostInterested, account, notifications
│   │   └── utils/               # deviceTier, tmdbImages, responsive, storage, formatters
│   ├── app.json                 # Expo SDK 58 config, adaptive icon & splash plugins
│   └── eas.json                 # EAS preview (.apk) & production (.aab) profiles
│
└── server/
    └── src/
        ├── controllers/         # auth, discover, movie, notification, schedule, social, status
        ├── middleware/          # protect & optionalProtect JWT auth middleware
        ├── models/              # User, Movie, Person, Review, Collection, Watchlist,
        │                        # WatchHistory, Interest, Contribution, Notification,
        │                        # OttSpotlight, SearchCache, TalkOfTheTown
        ├── routes/              # authRoutes, discoverRoutes, movieRoutes,
        │                        # notificationRoutes, socialRoutes
        ├── services/            # tmdbService, discoveryService, mostInterestedService,
        │                        # scheduleService, talkOfTheTownService, emailService,
        │                        # notificationService, pushNotificationService & crons
        └── index.js             # Express bootstrap, gzip, security guards & health endpoints
```

### API Route Groups

| Route Prefix | Auth | Summary |
| --- | --- | --- |
| `GET /` & `GET /api/health` | Public | Render boot probes & MongoDB readiness check |
| `/api/auth/*` | Public / JWT | Signup OTP, verification, login, Google auth, password reset, profile & stats |
| `GET /api/discover/home` | JWT (`protect`) | Aggregated home dashboard with `ETag` / `304` (`120 req/min`) |
| `/api/movies/*` | JWT (`protect`) | Media details, season credits, person, search, global search, schedule & browse feeds |
| `/api/social/*` | JWT (`protect`) | Reviews, likes, comments, collections, watchlist, watch history, interests, follows & contributions |
| `/api/notifications/*` | JWT (`protect`) | Notification center, read state, Expo push tokens & notification preferences |

</details>

---

## 🛠️ Local Setup & Build

### Prerequisites
- **Node.js** `v20+` (production runs on Node `24`)
- **MongoDB** (local instance or MongoDB Atlas cluster with `0.0.0.0/0` network access for cloud deploy)
- **TMDB** Read Access Token (`TMDB_READ_ACCESS_TOKEN`)
- **Resend** or **Brevo** API key for production email delivery (or Gmail App Password for local dev)

### 1. Start the Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Configure MONGO_URI, JWT_SECRET, TMDB_READ_ACCESS_TOKEN, and RESEND_API_KEY + EMAIL_FROM (or EMAIL_USER / EMAIL_PASS)
npm run dev
```

### 2. Start the Mobile App (`mobile/`)
```bash
cd ../mobile
npm install
cp .env.example .env
# Set EXPO_PUBLIC_USE_LOCAL_API=1 in .env for local LAN development
npx expo start
```

### 3. Build Android APK (`mobile/`)
```bash
cd mobile
npm run build:apk   # runs: eas build -p android --profile preview
```

---

## 📜 License

Licensed under the **MIT License**.
