# Cineverse 🎬✨

> The ultimate cinematic companion — discover trending movies, explore real-time community buzz, track your watchlists, and seamlessly synchronize your film journey across all devices.

---

## 🌟 Overview

**Cineverse** is a full-stack media discovery and social tracking platform built with **React Native (Expo SDK 54)** and **Node.js (Express & MongoDB)**. It integrates directly with The Movie Database (TMDB) to deliver real-time theatrical and streaming schedules, comprehensive season-by-season TV breakdowns, algorithmic community rankings, and a unified collection management experience.

---

## 🚀 Key Features

- **🔥 Dynamic Discovery & "Talk of the Town"**
  - Algorithmic buzz meter factoring in global TMDB popularity, vote momentum, upcoming theatrical hype, and community reviews.
  - Multi-tier filtering for Movies, Web Series, and Trending releases.

- **⏱️ Interactive Release Schedule & Calendar**
  - Grouped chronologically: *Today, Tomorrow, This Week, Next Week, and Coming Soon*.
  - Direct OTT streaming destination badges (Netflix, Prime Video, JioHotstar, SonyLIV, Crunchyroll, Zee5).

- **📊 Deep Media Details & Visual Sentiment Meter**
  - High-impact cinematic backdrops, cast & crew rails, and high-contrast production house logos.
  - Custom SVG sentiment gauge rendering Cineverse community sentiment vs. TMDB scores.
  - Full multi-season TV tracking with episode cards, air dates, and overviews.

- **🔄 Global Synchronization & Single Source of Truth**
  - Instant bi-directional state sync: changes made in Media Details immediately reflect in Collections (*Watch Later*, *Watch History*, *Custom Collections*) without page reloads.
  - Independent lifecycle management: removing an item from Watch Later preserves user reviews, watch history, and collection memberships.

- **🔔 Smart Release Notifications**
  - Automated cron jobs alerting users when anticipated movies or episodes land on OTT or theaters.

- **🔐 Robust Authentication & Security**
  - JWT-based authentication with bcrypt password hashing and Nodemailer OTP email verification.

---

## 🏗️ Architecture & Project Structure

```
Moctale_lite/
├── mobile/                  # React Native (Expo) Frontend
│   ├── app/                 # Expo Router file-based navigation
│   │   ├── (auth)/          # Authentication flow (Login, Signup, Forgot Password)
│   │   ├── (tabs)/          # Main tabs (Discover, Calendar, Lounge, Collections, Profile)
│   │   ├── media/[id].tsx   # Comprehensive movie/show detail screen
│   │   └── review/[id].tsx  # User review & rating submission screen
│   ├── assets/              # Logos, splash screens, streaming partner icons
│   └── src/
│       ├── api/             # Axios API client with bearer token interception
│       ├── components/      # Modular UI components, rails, and meters
│       ├── context/         # AuthContext & Global UserActivityContext
│       ├── services/        # Client-side API services
│       └── utils/           # Formatters, storage, and helpers
│
└── server/                  # Node.js Express Backend
    └── src/
        ├── controllers/     # Route logic (auth, movies, schedule, social, notifications)
        ├── middleware/      # JWT authentication and validation
        ├── models/          # Mongoose schemas (User, Movie, Collection, Watchlist, etc.)
        ├── routes/          # RESTful endpoints
        └── services/        # TMDB sync, email OTP, and cron workers
```

---

## 🛠️ Tech Stack

- **Mobile:** React Native, Expo 54, Expo Router, TypeScript, React Native SVG, Lucide Icons, Expo Linear Gradient.
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, Axios, Nodemailer, node-cron.
- **External APIs:** The Movie Database (TMDB) API v3/v4.
- **Build & Deployment:** Expo Application Services (EAS Build) for Android APK & AAB.

---

## ⚙️ Getting Started

### Prerequisites
- Node.js (v18 or v20 recommended)
- MongoDB instance (local or MongoDB Atlas)
- Expo Go app or Android Emulator

### 1. Server Setup
```bash
cd server
npm install
cp .env.example .env
# Fill in your PORT, MONGO_URI, JWT_SECRET, TMDB_ACCESS_TOKEN, etc.
npm run dev
```

### 2. Mobile Setup
```bash
cd ../mobile
npm install
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your backend (e.g. http://192.168.1.X:5000/api)
npx expo start
```

---

## 🚀 Release v1.0.0 Notes (Nov 29, 2026)
- **Zero-Latency Global State Sync:** Unified collection actions, watch states, and user reviews across all mobile screens and backend datastores.
- **TMDB Automated Synchronization:** Multi-season TV and theatrical release calendar with dynamic "Talk of the Town" scoring.
- **Standalone Android APK & AAB Ready:** Pre-configured EAS build profiles with production app icons, splash screens, and video reveal animations.

---

## 📜 License
This project is licensed under the MIT License.
