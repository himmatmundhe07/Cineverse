# Moctale — Movie Discovery & Social Community Platform

## Mobile App (React Native + Expo)

An all-in-one entertainment discovery, database, tracking, and social community mobile app.

### Design Inspiration
- 🎬 **IMDb** — comprehensive metadata, cast/crew, ratings
- 📖 **Letterboxd** — movie diary, custom collections, logging
- 🌙 **Moctale** — dark editorial UI, "Most Interested" hype mechanic
- 📺 **JustWatch** — country-specific OTT availability discovery

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm 9+
- Expo Go app on your phone (for development)

### Installation

```bash
cd mobile
npm install
```

### Environment Setup
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Fill in your API keys (see the [Account Setup Guide](#account-setup) below).

### Run the App

```bash
# Start Expo development server
npm start

# Or run directly on Android
npm run android

# Or run on iOS (macOS only)
npm run ios
```

---

## 📁 Project Structure

```
mobile/
├── app/                     # Expo Router — file-based navigation
│   ├── (tabs)/              # Bottom tab screens
│   │   ├── index.tsx        # Discover / Home
│   │   ├── calendar.tsx     # Release Calendar
│   │   ├── lounge.tsx       # Community Lounge
│   │   ├── library.tsx      # Personal Library
│   │   └── profile.tsx      # User Profile
│   ├── media/[id].tsx       # Movie/TV Detail
│   ├── search.tsx           # Global Search
│   └── _layout.tsx          # Root layout
│
└── src/
    ├── components/
    │   ├── home/
    │   │   ├── MostInterestedRail.tsx   # 🔥 Hype ranking rail
    │   │   ├── TwoColumnGrid.tsx        # 2-column poster grid
    │   │   └── HorizontalPosterRail.tsx # Horizontal scroll rail
    │   └── ui/
    │       └── AppHeader.tsx            # Top navigation header
    ├── constants/            # Design tokens (colors, typography, layout)
    ├── data/                 # Mock data for Phase 1 development
    ├── screens/              # Full screen components
    ├── types/                # TypeScript types
    └── utils/                # Shared utilities (formatters, etc.)
```

---

## 🎨 Design System

| Token | Value | Usage |
|:---|:---|:---|
| `bg.primary` | `#0B0B0F` | OLED canvas background |
| `bg.elevated` | `#16161E` | Cards, modals |
| `accent.hype` | `#FF6B2C` | Flame icon, Interested counters |
| `verdict.perfect` | `#10B981` | Perfect badge |
| `verdict.goForIt` | `#3B82F6` | Go For It badge |
| `verdict.timepass` | `#F59E0B` | Timepass badge |
| `verdict.skipIt` | `#EF4444` | Skip It badge |

---

## 🔑 Account Setup

You'll need accounts for these services:

### Required for Phase 1
| Service | Purpose | Sign Up |
|:---|:---|:---|
| **TMDB** | Movie/TV metadata API | [themoviedb.org](https://www.themoviedb.org/signup) — Free |
| **MongoDB Atlas** | Primary database | [mongodb.com/atlas](https://www.mongodb.com/cloud/atlas/register) — Free tier |
| **Expo** | Build & deploy mobile app | [expo.dev](https://expo.dev/signup) — Free |

### Required for Phase 3+
| Service | Purpose | Sign Up |
|:---|:---|:---|
| **Clerk** | Authentication (login/signup) | [clerk.com](https://clerk.com) — Free tier |
| **Redis** | Caching & job queues | [upstash.com](https://upstash.com) — Free tier (serverless Redis) |
| **Cloudinary** | Image & media storage | [cloudinary.com](https://cloudinary.com) — Free tier |

### Optional / Later
| Service | Purpose |
|:---|:---|
| **OMDb** | IMDb score enrichment |
| **Render / Railway** | Backend deployment |

---

## 📋 Development Phases

| Phase | Status | Description |
|:---|:---|:---|
| Phase 1 | 🚧 **In Progress** | Foundation — UI, TMDB ingestion, Discovery |
| Phase 2 | ⏳ Planned | TV Shows, Cast profiles, Calendar, OTT |
| Phase 3 | ⏳ Planned | Authentication, User Profiles, Library |
| Phase 4 | ⏳ Planned | Ratings, Reviews, Social, Collections |
| Phase 5 | ⏳ Planned | Personalization, Taste Profiles, Alerts |
| Phase 6 | ⏳ Planned | Admin Dashboard, Production Deploy |

