# Cineverse: "Talk of the Town" — Unified v2 Architecture & Upgrade Guide

This document merges your original production architecture (schemas, 8-stream ingestion, Bayesian rating, franchise caps, admin overrides, and `/explain` diagnostics) with targeted algorithmic and engineering upgrades to eliminate regional bias, cold-start penalties, and quota conflicts.

---

## 1. Summary of Key Improvements (v1 to v2)

| Area | Original (v1) | Upgraded (v2) | Why It Matters |
| :--- | :--- | :--- | :--- |
| **Popularity Normalization** | Global `POP_MAX = 600` | **Per-Industry Bucket `POP_MAX`** | Prevents Indian web series and regional films (which peak at 40–100 on TMDB) from suffering a 30+ point handicap against Hollywood. |
| **Cold-Start Trailers** | Fixed 20% weight on $S_{sust}$ | **Dynamic Weight Redistribution** ($< 72\text{h}$ history) | Stops brand-new trailer drops (e.g., *Avengers: Doomsday*) from losing 20 points simply because they lack 7-day snapshot history. |
| **Diversity Rules** | Minimum 30–40% regional quota | **Absolute Quality Gate ($\ge 58$) + Max Caps** | Eliminates the contradiction between "never pad" and "minimum quotas." Low-scoring titles never sneak in. |
| **Bad-Movie Penalty** | Flat 40% penalty if $R < 5.0$ | **Velocity-Aware Penalty** (15% while surging, 40% once declining) | Allows viral, heavily discussed flops (e.g., *Adipurush*) to appear during opening-week buzz, then evicts them immediately. |
| **Schema Completeness** | Missing `collectionId` & result TTL | Added `collectionId`, `industryBucket`, and 30d TTL | Enables actual franchise capping, bucket scoring, and prevents unbounded MongoDB growth. |
| **Regional Coverage** | `hi\|te\|ta\|ml\|kn` | Added `mr\|bn\|pa` (Marathi, Bengali, Punjabi) | Aligns ingestion with Cineverse's full pan-Indian cinema vision. |
| **Snapshot Lookups** | Exact 24h timestamp match | **Windowed Lookup** ($\pm 3\text{h}$ tolerance) | Prevents failed velocity calculations when cron jobs drift by a few minutes. |

---

## 2. Candidate Discovery Pipeline & Industry Bucketing

Keep your 8 parallel TMDB endpoints, with one addition to Stream 7 (`mr|bn|pa`) and an explicit **Industry Bucket** tag assigned during ingestion.

### Updated Stream 7 (Indian Regional Cinema)
```text
GET /discover/movie?with_original_language=hi|te|ta|ml|kn|mr|bn|pa&sort_by=popularity.desc
```

### Industry Bucket Assignment
Assign every candidate an `industryBucket` based on `mediaType`, `original_language`, and `origin_country`:

| `industryBucket` | Matching Criteria | `POP_MAX` Baseline |
| :--- | :--- | :--- |
| `hollywood` | `mediaType: 'movie'`, `originalLanguage: 'en'` | `600` |
| `bollywood` | `mediaType: 'movie'`, `originalLanguage: 'hi'` | `250` |
| `south_indian` | `mediaType: 'movie'`, `originalLanguage` in `['te', 'ta', 'ml', 'kn']` | `200` |
| `regional_indian` | `mediaType: 'movie'`, `originalLanguage` in `['mr', 'bn', 'pa', 'gu']` | `80` |
| `indian_tv` | `mediaType: 'tv'`, `originCountry` includes `'IN'` or Indian language | `100` |
| `global_other` | All other international movies, anime, and global TV shows | `350` |

*Note: Once you have 30 days of snapshots, you can optionally replace these static `POP_MAX` constants with the dynamic 95th percentile of each bucket.*

---

## 3. Time-Series Snapshots & Drift-Safe Lookups

Keep your 6-hour snapshot cadence and 14-day TTL. When computing velocity ($S_{vel}$), **never** query for an exact timestamp (`now - 24h`). Use a tolerance window:

```javascript
// Find the snapshot closest to 24 hours ago (at least 21 hours old, max 30 hours old)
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

## 4. Upgraded 5-Dimension Scoring Engine

Every dimension is normalized to $[0, 100]$.

### Dimension A: Bucket-Normalized Popularity ($S_{pop}$)
$$S_{pop} = \min\left(100, \frac{\ln(1 + \text{popularity})}{\ln(1 + \text{POP\_MAX}_{\text{bucket}})} \times 100\right)$$

*Result:* An Indian web series (*Dhindora S2*) at popularity `60` in `indian_tv` (`POP_MAX = 100`) scores $\approx 89$, competing fairly against a Hollywood blockbuster at popularity `400` in `hollywood` (`POP_MAX = 600`), which scores $\approx 94$.

---

### Dimension B: Buzz Velocity ($S_{vel}$)
Measure relative popularity acceleration and raw vote growth over 24h (and 72h if available):

$$\Delta_{pop} = \frac{\text{popularity}_{now} - \text{popularity}_{24h}}{\max(10, \text{popularity}_{24h})}$$

$$\Delta_{votes} = \text{voteCount}_{now} - \text{voteCount}_{24h}$$

Map the combined velocity signal through a sigmoid curve to $[0, 100]$.

---

### Dimension C: Sustained Interest ($S_{sust}$) — With Cold-Start Protection
Evaluate stability across 7–14 days of snapshots using the coefficient of variation ($CV = \frac{\sigma}{\mu}$) and average popularity relative to the bucket's 80th percentile.

* **Cold-Start Rule:** If a title has **fewer than 72 hours of snapshot history** (e.g., a brand-new trailer drop or surprise announcement), do not score $S_{sust}$ as `0`. Instead, use the **Cold-Start Weight Formula** below.

---

### Dimension D: Freshness & Event Catalyst ($S_{fresh}$)
1. **Unreleased / Upcoming:**
   - Proximity bonus peaking 7–30 days before release.
   - **Trailer Event Bonus:** Check `videos.results` for `official: true` and `type` in `['Trailer', 'Teaser']` with `published_at` within the last 14 days (+25 boost, decaying daily).
2. **Current Releases ($\le 45$ days):** Base score $80 - 100$ with a 21-day half-life.
3. **Older Releases ($> 45$ days):** Rapid decay unless a new OTT provider appears in `watch/providers` for region `IN`.

---

### Dimension E: Audience Reception ($S_{rec}$) & Velocity-Aware Penalty
Keep your **Bayesian Weighted Rating** ($m = 50, C = 6.8$):

$$WR = \frac{v}{v + m} R + \frac{m}{v + m} C$$

Scale $WR$ to $[0, 100]$ ($S_{rec} = WR \times 10$).

* **Upgraded Penalty Guard** (for titles with $R < 5.0$ and $v > 200$):
  * If $S_{vel} \ge 60$ (actively surging/viral): apply a **15% penalty** to the composite score.
  * If $S_{vel} < 60$ (hype cooling down): apply a **40% penalty** to evict it quickly.

---

### Composite Buzz Score (Standard vs. Cold-Start)

* **Standard Mode ($\ge 72\text{h}$ of snapshot history):**
$$\text{BuzzScore} = 0.25 S_{pop} + 0.25 S_{vel} + 0.20 S_{sust} + 0.15 S_{fresh} + 0.15 S_{rec}$$

* **Cold-Start Mode ($< 72\text{h}$ of snapshot history):**
$$\text{BuzzScore} = 0.25 S_{pop} + 0.37 S_{vel} + 0.23 S_{fresh} + 0.15 S_{rec}$$
*(The 20% $S_{sust}$ weight is temporarily redistributed: +12% to $S_{vel}$, +8% to $S_{fresh}$.)*

---

## 5. Qualification Gate, Active Pulse & Diversity Caps

Apply these filters strictly in order after scoring:

1. **Hard Quality Gate:** Drop any candidate with $\text{BuzzScore} < 58.0$.
2. **Active Pulse Check (Anti-Stale Guard):** To prevent evergreen classics (*Interstellar*, *3 Idiots*) from camping in the list, a candidate must satisfy **at least one**:
   * $S_{vel} \ge 40$ (active momentum), **OR**
   * $S_{fresh} \ge 50$ (recent release, OTT drop, or trailer within 14 days), **OR**
   * $\Delta_{votes, 7d} > 25$ (active ongoing audience engagement).
3. **Sort:** Order remaining candidates by `BuzzScore` descending.
4. **Franchise Cap:** Keep at most **1 title per `collectionId`** (if `collectionId !== null`).
5. **Max-Cap Diversity (Replaces Minimum Quotas):**
   * **Max 5 titles** from any single `industryBucket` (prevents Hollywood or Bollywood from taking all 10 slots).
   * **Max 7 titles** of a single `mediaType` (ensures TV/Web Series aren't crowded out when they qualify).
   * *Never pull in a title scoring $< 58.0$ to satisfy a balance rule.*
6. **Admin Overrides & Slice:** Apply `exclude` bans, insert `pin` overrides at positions 1–3, apply `customBadge`, and slice to `min(list.length, 10)`. If 0 titles qualify, return `[]` and hide the section in the app.

---

## 6. Updated Mongoose Schemas (Key Additions Highlighted)

```javascript
// 1. TalkCandidate.js (Added industryBucket & collectionId)
const talkCandidateSchema = new mongoose.Schema({
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ['movie', 'tv'], required: true },
  title: { type: String, required: true },
  industryBucket: {
    type: String,
    enum: ['hollywood', 'bollywood', 'south_indian', 'regional_indian', 'indian_tv', 'global_other'],
    required: true,
  },
  collectionId: { type: Number, default: null }, // Required for Franchise Cap
  originalLanguage: { type: String },
  genres: [String],
  releaseDate: { type: String },
  posterPath: { type: String },
  backdropPath: { type: String },
  latestPopularity: { type: Number, default: 0 },
  latestVoteCount: { type: Number, default: 0 },
  latestVoteAverage: { type: Number, default: 0 },
  hasRecentTrailer: { type: Boolean, default: false },
  lastIngestedAt: { type: Date, default: Date.now },
}, { timestamps: true });

talkCandidateSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });

// 2. TalkOfTownResult.js (Added 30-day TTL to prevent unbounded growth)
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
  }],
});
```

---

## 7. Infrastructure & Scaling Notes

* **MVP (Single Server):** `node-cron` + 10-minute in-memory RAM cache is fine for initial launch. Guard the boot-time execution by checking if the latest `TalkOfTownResult.computedAt` is less than 6 hours old—this avoids burning TMDB API calls on every Render/Railway redeploy.
* **Production Scale (Multi-Instance):** Migrate the 6-hour trigger to a **BullMQ repeatable job** and store the `GET /api/movies/talk-of-the-town` JSON payload in **Redis** (`TTL: 600s`).
* **Tuning via `/explain`:** Run the pipeline for 7 days and inspect `GET /api/movies/talk-of-the-town/explain`. Check whether `58.0` is too strict or too loose for your live candidate pool, and adjust the threshold or bucket `POP_MAX` values based on real snapshot data.