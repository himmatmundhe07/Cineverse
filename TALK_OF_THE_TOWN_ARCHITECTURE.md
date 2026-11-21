# Cineverse: "Talk of the Town" — Unified v2 Architecture & Implementation Specification

---

## 1. Executive Summary & Problem Formulation

In modern entertainment discovery, users are overwhelmed by hundreds of concurrent releases, announcements, teasers, and streaming drops across Hollywood, Indian cinema (Bollywood, Tollywood, Kollywood, Sandalwood, Mollywood, Marathi, Bengali, Punjabi), European cinema, and anime.

Standard trending sections suffer from critical systemic flaws:
- **Raw Popularity Bias:** TMDB's internal `popularity` score is heavily skewed by page-view bots, legacy traffic, or one-off social bursts, and heavily biased toward Hollywood.
- **Release-Date Naivety:** Standard "Now Playing" or "New Releases" treat every Friday release as equal, regardless of whether a title has zero buzz or genuine viral interest.
- **Premature Eviction:** Word-of-mouth hits (*12th Fail*, *Kantara*, *Oppenheimer*) often maintain massive audience traction 20–30 days after release, yet get pushed out by newer, mediocre titles.
- **Pre-Release Invisibility:** Highly anticipated event films (*Avengers: Doomsday*, *Pushpa 2*) often generate the strongest conversational momentum months before release when a teaser or trailer drops.
- **Quota & Cold-Start Traps:** Enforcing minimum quotas forces low-scoring filler into top feeds, while fixed sustained interest weights unfairly penalize newly dropped trailers that lack historical snapshots.

### Core Principle
**"Talk of the Town"** evaluates **conversational momentum and genuine audience interest** across 5 normalized dimensions with per-industry bucketing, cold-start adaptation, and velocity-aware penalties. It runs completely independently of internal user data (solving the cold-start problem for a new app) using the TMDB API as its sole external data provider.

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
    subgraph TMDB ["TMDB API v3 (Sole External Source)"]
        T1["/trending/movie/day & /week"]
        T2["/trending/tv/day & /week"]
        T3["/movie/now_playing (IN & US)"]
        T4["/movie/upcoming (IN & US)"]
        T5["/discover/movie (Regional Indian: hi, te, ta, ml, kn, mr, bn, pa)"]
        T6["/discover/tv (Indian Web Series)"]
        T7["/movie/{id} & /tv/{id} (append_to_response: videos,credits,watch/providers)"]
    end

    subgraph Cron ["Collector & Ranking Engine (node-cron: 6-hour interval)"]
        C1["Candidate Ingestion & Deduplication<br/>Key: { tmdbId, mediaType }"]
        C2["Industry Bucketing & Collection Mapping<br/>(collectionId & industryBucket)"]
        C3["Record Time-Series Snapshot<br/>(Popularity, Votes, Rating)"]
        C4["Algorithmic Scoring Engine (5 Dimensions)<br/>Bucket-Normalized Pop & Cold-Start Mode"]
        C5["Active Pulse Check & Quality Gate (Score >= 58.0)"]
        C6["Franchise Cap (1 per Collection) & Max-Cap Diversity"]
        C7["Admin Override Integration & Badge Assignment"]
    end

    subgraph MongoDB ["MongoDB Atlas Collections"]
        M1[("TalkCandidate")]
        M2[("PopularitySnapshot (14d TTL)")]
        M3[("TalkOfTownResult (30d TTL)")]
        M4[("TalkAdminOverride (Pins & Bans)")]
    end

    subgraph API ["Express Server (Node.js)"]
        A1["GET /api/movies/talk-of-the-town<br/>(RAM Cache: 10m TTL)"]
        A2["GET /api/movies/talk-of-the-town/explain<br/>(Scoring breakdown for inspection)"]
    end

    subgraph UI ["Cineverse Mobile App (Expo / React Native)"]
        U1["DiscoverScreen TwoColumnGrid"]
        U2["Dynamic Buzz Badges & Media Type Tags"]
    end

    T1 & T2 & T3 & T4 & T5 & T6 --> C1
    C1 --> C2
    C2 --> T7
    C2 --> M1
    C2 --> C3 --> M2
    M1 & M2 --> C4
    C4 --> C5 --> C6 --> C7
    M4 --> C7
    C7 --> M3
    M3 --> A1 & A2
    A1 --> U1
    U1 --> U2
```

---

## 3. Candidate Discovery Pipeline & Industry Bucketing

To ensure comprehensive pan-Indian and global coverage, the discovery collector queries **8 targeted TMDB endpoints** in parallel:

| Stream | Endpoint & Parameters | Objective |
| :--- | :--- | :--- |
| **Global Movie Momentum (Daily)** | `GET /trending/movie/day` | Major global & Hollywood releases |
| **Global Movie Momentum (Weekly)** | `GET /trending/movie/week` | Multi-day staying power |
| **Global TV / Web Series** | `GET /trending/tv/day` & `/week` | Streaming phenomena & episodic releases |
| **Active Box Office (India)** | `GET /movie/now_playing?region=IN` | Indian theatrical landscape |
| **Upcoming Theatrical Events (India)** | `GET /movie/upcoming?region=IN` | Pre-release hype (trailers, countdowns) |
| **Active Indian Movies (45d window)** | `GET /discover/movie?with_origin_country=IN&primary_release_date.gte={45d_ago}&primary_release_date.lte={today}&sort_by=popularity.desc` | Recent Indian theatrical releases |
| **Upcoming Indian Movies (180d window)** | `GET /discover/movie?with_origin_country=IN&primary_release_date.gte={today}&primary_release_date.lte={180d_ahead}&sort_by=popularity.desc` | Upcoming Indian blockbusters |
| **Active Indian Web Series (45d window)** | `GET /discover/tv?with_origin_country=IN&air_date.gte={45d_ago}&air_date.lte={today}&sort_by=popularity.desc` | Fresh Indian OTT originals (*Panchayat*, *Mirzapur*) |
| **Regional Indian Cinema (45d to 180d)** | `GET /discover/movie?with_original_language=hi\|te\|ta\|ml\|kn\|mr\|bn\|pa&primary_release_date.gte={45d_ago}&primary_release_date.lte={180d_ahead}&sort_by=popularity.desc` | High-traction regional Indian releases |

### Industry Bucket Classification & POP_MAX Baselines:
Every ingested candidate is tagged with an `industryBucket` used for fair popularity normalization:

| `industryBucket` | Matching Criteria | `POP_MAX` Baseline |
| :--- | :--- | :--- |
| `hollywood_western` | `originalLanguage: 'en'` (movies & Western TV shows) | `600` |
| `bollywood` | `mediaType: 'movie'`, `originalLanguage: 'hi'` | `120` |
| `south_indian` | `mediaType: 'movie'`, `originalLanguage` in `['te', 'ta', 'ml', 'kn']` | `120` |
| `regional_indian` | `mediaType: 'movie'`, `originalLanguage` in `['mr', 'bn', 'pa', 'gu']` | `60` |
| `indian_tv` | `mediaType: 'tv'`, `originCountry` includes `'IN'` or Indian language | `60` |
| `global_other` | Strictly non-English international movies, European TV, and anime | `250` |

### Stratified Pre-Enrichment Slicing:
Candidates are partitioned into Indian and Global pools prior to `/movie/{id}` and `/tv/{id}` enrichment:
- Top 45 Indian Candidates
- Top 35 Global / Western Candidates
- Total: 80 Enriched Candidates (guarantees Indian titles are not displaced by raw global TMDB scores)

---

## 4. Time-Series Snapshots & Drift-Safe Lookups

Snapshots run every 6 hours with a 14-day TTL. When computing velocity ($S_{vel}$), the system uses **windowed lookups** ($\pm 3\text{h}$ tolerance) rather than exact timestamp matches to prevent cron jitter failures:

```javascript
// Windowed 24-hour historical snapshot query:
const snapshot24h = await PopularitySnapshot.findOne({
  tmdbId,
  mediaType,
  timestamp: {
    $lte: new Date(Date.now() - 21 * 60 * 60 * 1000),
    $gte: new Date(Date.now() - 30 * 60 * 60 * 1000),
  },
}).sort({ timestamp: -1 });
```

---

## 5. Algorithmic Scoring Engine (5 Dimensions)

Every candidate is evaluated across 5 normalized dimensions $[0, 100]$:

### Dimension A: Bucket-Normalized Popularity ($S_{pop}$)
$$S_{pop} = \min\left(100, \frac{\ln(1 + \text{popularity})}{\ln(1 + \text{POP\_MAX}_{\text{bucket}})} \times 100\right)$$
*Indian web series and regional gems compete on an even playing field with global blockbusters.*

### Dimension B: Buzz Velocity ($S_{vel}$)
$$\Delta_{pop} = \frac{\text{popularity}_{now} - \text{popularity}_{24h}}{\max(10, \text{popularity}_{24h})}$$
$$\Delta_{votes} = \text{voteCount}_{now} - \text{voteCount}_{24h}$$
Mapped through a sigmoid function to $[0, 100]$. Captures trailer drops, opening weekend surges, and viral spread.

### Dimension C: Sustained Interest ($S_{sust}$) — With Cold-Start Protection
Evaluates stability over 7–14 days using coefficient of variation ($CV = \frac{\sigma}{\mu}$) and sustained popularity level.
- **Cold-Start Rule:** If a candidate has **fewer than 72 hours of snapshot history** (e.g. brand-new trailer drop or breaking announcement), it is evaluated in **Cold-Start Mode** rather than penalized with a 0 score.

### Dimension D: Freshness & Event Catalyst ($S_{fresh}$)
1. **Unreleased / Upcoming:** Proximity bonus peaking 7–30 days before release + **Trailer Event Bonus** (+25 boost if official trailer released in last 14 days, decaying daily).
2. **Current Releases ($\le 45$ days):** Base score 80–100 with a 21-day half-life.
3. **Older Releases ($> 45$ days):** Decays rapidly unless newly added to Indian OTT flatrate platforms (`watch/providers`).

### Dimension E: Audience Reception Quality ($S_{rec}$) & Velocity-Aware Penalty
Bayesian Weighted Rating ($m = 50, C = 6.8$):
$$WR = \frac{v}{v + m} R + \frac{m}{v + m} C \quad \longrightarrow \quad S_{rec} = WR \times 10$$

**Velocity-Aware Bad-Movie Penalty Guard** (if $R < 5.0$ and $v > 200$):
- If $S_{vel} \ge 60$ (actively viral/surging): apply a **15% penalty** to composite score (accommodates opening-week cultural discussion).
- If $S_{vel} < 60$ (hype cooled): apply a **40% penalty** to evict immediately.

---

## 6. Composite Buzz Score (Standard vs. Cold-Start)

- **Standard Mode ($\ge 24\text{h}$ / $\ge 3$ snapshots of history):**
$$\text{BuzzScore} = 0.25 S_{pop} + 0.25 S_{vel} + 0.20 S_{sust} + 0.15 S_{fresh} + 0.15 S_{rec}$$

- **Cold-Start Mode ($< 24\text{h}$ of snapshot history):**
$$\text{BuzzScore} = 0.45 S_{pop} + 0.40 S_{fresh} + 0.15 S_{rec}$$
*($S_{vel} = 0\%$ and $S_{sust} = 0\%$, with heavy emphasis on fresh releases $\le 30$ days and official trailers $\le 14$ days).*

---

## 7. Qualification Gate, Active Pulse & India-First Caps

Applied strictly in sequential order:

1. **Hard Quality Gate:** Drop any candidate with $\text{BuzzScore} < 58.0$ (never pad).
2. **Hard Recency Gate:**
   - Drop any title where `daysSinceRelease > 60` unless it has an active official trailer (or verified velocity spike $\Delta_{pop} \ge 0.40$ and $\Delta_{votes} \ge 15$).
   - Eliminates back-catalog 2024 releases with zero current buzz.
3. **Sort:** Order remaining candidates by `BuzzScore` descending.
4. **Franchise Cap:** Keep at most **1 title per `collectionId`** (if `collectionId !== null`).
5. **India-First Content Caps:**
   - **Max 4 titles** of all non-Indian content combined (`hollywood_western` + `global_other`), preserving 60%–70% of slots for Indian cinema and web series.
   - **Max 5 titles** from any single `industryBucket`.
   - **Max 7 titles** of a single `mediaType`.
   - *Never pull in a title scoring $< 58.0$ to satisfy diversity.*
6. **Admin Overrides & Sizing:**
   - Apply `exclude` bans.
   - Insert `pin` overrides at positions 1–3.
   - Apply `customBadge` if defined.
   - Slice to $\min(\text{list.length}, 10)$. If 0 titles qualify, return `[]` and hide the section in the app.

---

## 8. Explainability: Contextual Buzz Badges

| Primary Driver | Assigned Badge Label | Example Scenario |
| :--- | :--- | :--- |
| Highest $S_{vel}$ | `"Fastest Rising Buzz"` | New trailer dropped 3 days ago |
| High $S_{sust}$ & $S_{rec}$ | `"Box Office Momentum"` | Week 3 theatrical hit with strong word-of-mouth |
| Upcoming with Trailer | `"Anticipated Event"` | Blockbuster scheduled for theatrical premiere |
| High TV Velocity | `"Streaming Sensation"` | Trending new season of a web series |
| High Across All Dimensions | `"Global Phenomenon"` | Massive consensus blockbuster |

---

## 9. Mongoose Schemas (Unified v2)

```javascript
// 1. TalkCandidate.js
const talkCandidateSchema = new mongoose.Schema({
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ['movie', 'tv'], required: true },
  title: { type: String, required: true },
  industryBucket: {
    type: String,
    enum: ['hollywood', 'bollywood', 'south_indian', 'regional_indian', 'indian_tv', 'global_other'],
    required: true,
  },
  collectionId: { type: Number, default: null }, // Required for franchise cap
  originalLanguage: { type: String },
  originCountry: [String],
  genres: [String],
  releaseDate: { type: String },
  posterPath: { type: String },
  backdropPath: { type: String },
  latestPopularity: { type: Number, default: 0 },
  latestVoteCount: { type: Number, default: 0 },
  latestVoteAverage: { type: Number, default: 0 },
  hasRecentTrailer: { type: Boolean, default: false },
  recentTrailerPublishedAt: { type: Date, default: null },
  lastIngestedAt: { type: Date, default: Date.now },
}, { timestamps: true });
talkCandidateSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });

// 2. PopularitySnapshot.js
const popularitySnapshotSchema = new mongoose.Schema({
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ['movie', 'tv'], required: true },
  timestamp: { type: Date, default: Date.now, expires: 1209600 }, // 14-day TTL
  popularity: { type: Number, required: true },
  voteCount: { type: Number, required: true },
  voteAverage: { type: Number, required: true },
});
popularitySnapshotSchema.index({ tmdbId: 1, mediaType: 1, timestamp: -1 });

// 3. TalkOfTownResult.js
const talkOfTownResultSchema = new mongoose.Schema({
  computedAt: { type: Date, default: Date.now, expires: 2592000 }, // 30-day TTL
  titles: [{
    tmdbId: Number,
    mediaType: String,
    title: String,
    posterPath: String,
    backdropPath: String,
    releaseDate: String,
    releaseYear: Number,
    industryBucket: String,
    collectionId: Number,
    originalLanguage: String,
    genres: [String],
    buzzBadge: String,
    buzzScore: Number,
    scoringMode: { type: String, enum: ['standard', 'cold_start'] },
    scoreBreakdown: {
      popularityScore: Number,
      velocityScore: Number,
      sustainedScore: Number,
      freshnessScore: Number,
      receptionScore: Number,
    },
    communityStats: {
      interestedCount: Number,
      averageStars: Number,
      totalRatings: Number,
    }
  }],
});

// 4. TalkAdminOverride.js
const talkAdminOverrideSchema = new mongoose.Schema({
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ['movie', 'tv'], required: true },
  action: { type: String, enum: ['pin', 'exclude'], required: true },
  pinPosition: { type: Number, min: 1, max: 10 },
  customBadge: { type: String },
  active: { type: Boolean, default: true },
}, { timestamps: true });
talkAdminOverrideSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });
```

---

## 10. API Specifications & Safe Boot Guard

### Safe Boot Guard:
On server boot, check if the latest `TalkOfTownResult.computedAt` is `< 6 hours old`. If fresh results already exist, skip redundant re-ingestion to avoid burning TMDB rate limits upon server restarts.

### Endpoints:
- `GET /api/movies/talk-of-the-town`: Serves active 0–10 titles (with 10-minute RAM cache + MongoDB fallback). Response time: `< 15ms`.
- `GET /api/movies/talk-of-the-town/explain`: Diagnostic endpoint returning scoring breakdowns, velocity deltas, cold-start mode, and disqualification rationales for administrative verification.
