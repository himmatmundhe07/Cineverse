# TMDB API v3 — Complete Developer Reference & Endpoints Guide

This reference summarizes the official **The Movie Database (TMDB) API v3** documentation (`https://developer.themoviedb.org`), tailored for backend integration (Node.js/Express) and mobile apps (Expo/React Native).

---

## 1. Core API Fundamentals

### Base URL
All REST API v3 requests use SSL and start with:
```text
https://api.themoviedb.org/3
```

### Authentication
TMDB supports two authentication methods. **Bearer Token (recommended)** is the modern default:

1. **Bearer Token Header (Recommended):**
   ```http
   Authorization: Bearer YOUR_TMDB_READ_ACCESS_TOKEN
   accept: application/json
   ```
2. **Query Parameter (Legacy):**
   ```text
   GET https://api.themoviedb.org/3/movie/550?api_key=YOUR_API_KEY
   ```

### Rate Limits, Caching & Licensing Rules
* **Rate Limiting:** Soft-throttled around **40–50 requests per second** per IP/key. Exceeding limits returns `HTTP 429 Too Many Requests`.
* **Maximum Cache Duration:** TMDB permits caching API responses for **up to 6 months**.
* **Free Tier vs. Commercial:** Free for non-commercial projects. Commercial apps generating revenue require a TMDB commercial license.
* **Mandatory Attribution:**
  * Display the approved TMDB logo in your app's **About / Credits** screen alongside the exact notice:
    > *"This product uses the TMDB API but is not endorsed or certified by TMDB."*
  * If displaying OTT/streaming availability (`/watch/providers`), credit **JustWatch** as the data source.

### Performance Booster: `append_to_response`
Instead of making 4 separate HTTP requests for a movie's details, cast, trailers, and similar titles, combine them into **one request**:
```text
GET /movie/{movie_id}?append_to_response=credits,videos,images,recommendations,watch/providers
```

---

## 2. Image & CDN URL Construction

TMDB endpoints return relative file paths (e.g., `"/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg"`). Construct the full image URL using:
```text
https://image.tmdb.org/t/p/{size}{file_path}
```

| Image Type | Recommended Mobile Sizes | Full-Res Size |
| :--- | :--- | :--- |
| **Posters (`poster_path`)** | `w185`, `w342`, `w500` | `original` |
| **Backdrops (`backdrop_path`)** | `w300`, `w780`, `w1280` | `original` |
| **Cast Profiles (`profile_path`)** | `w185`, `h632` | `original` |
| **OTT / Network Logos (`logo_path`)** | `w92`, `w154`, `w300` | `original` |

---

## 3. Complete API Endpoints Reference

### A. Search & External ID Lookup
| Method | Endpoint | Description & Key Query Params |
| :--- | :--- | :--- |
| `GET` | `/search/multi` | Search movies, TV shows, and people in one call (`query`, `page`, `include_adult`, `language`). |
| `GET` | `/search/movie` | Search movies only (`query`, `page`, `year`, `primary_release_year`, `region`). |
| `GET` | `/search/tv` | Search TV series only (`query`, `page`, `first_air_date_year`). |
| `GET` | `/search/person` | Search actors, directors, and crew (`query`, `page`). |
| `GET` | `/search/collection` | Search movie franchises/collections (e.g., *John Wick Collection*). |
| `GET` | `/find/{external_id}` | Look up TMDB items using an **IMDb ID** (`tt1375666`), TVDB ID, or Wikidata ID (`external_source=imdb_id`). |

---

### B. Trending & Curated Lists (Home Screen Feeds)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/trending/all/{time_window}` | Trending movies + TV + people (`time_window`: `day` or `week`). |
| `GET` | `/trending/movie/{time_window}` | Trending movies (`day` or `week`). |
| `GET` | `/trending/tv/{time_window}` | Trending TV shows (`day` or `week`). |
| `GET` | `/movie/now_playing` | Movies currently in theaters (`region`, `page`). |
| `GET` | `/movie/popular` | Currently popular movies (`region`, `page`). |
| `GET` | `/movie/top_rated` | All-time highest-rated movies (`region`, `page`). |
| `GET` | `/movie/upcoming` | Upcoming theatrical releases (`region`, `page`). |
| `GET` | `/tv/airing_today` | TV shows airing episodes today (`timezone`, `page`). |
| `GET` | `/tv/on_the_air` | TV shows airing in the next 7 days (`page`). |
| `GET` | `/tv/popular` | Currently popular TV shows (`page`). |
| `GET` | `/tv/top_rated` | All-time highest-rated TV shows (`page`). |

---

### C. Discover (Advanced Filtering & Weekly OTT Picks)
Use `/discover` to filter by OTT platform, genre, language, release year, and minimum rating.

| Method | Endpoint | Key Filter Parameters |
| :--- | :--- | :--- |
| `GET` | `/discover/movie` | `with_watch_providers` (e.g., `8` for Netflix), `watch_region` (e.g., `IN`), `with_genres`, `with_original_language` (e.g., `hi`, `en`), `sort_by` (`popularity.desc`, `vote_average.desc`), `vote_count.gte`, `primary_release_date.gte`. |
| `GET` | `/discover/tv` | Same filters as `/discover/movie`, plus `first_air_date.gte` and `with_networks`. |

---

### D. Movie Details & Sub-Resources
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/movie/{movie_id}` | Core metadata: title, overview, runtime, budget, revenue, genres, production companies. |
| `GET` | `/movie/{movie_id}/credits` | Full cast list (character names, order) and crew (director, writers). |
| `GET` | `/movie/{movie_id}/videos` | Trailers, teasers, clips (filter by `site: "YouTube"` and `type: "Trailer"`). |
| `GET` | `/movie/{movie_id}/images` | All backdrops, posters, and transparent title logos (`include_image_language=en,null`). |
| `GET` | `/movie/{movie_id}/watch/providers` | OTT streaming, rent, and buy availability grouped by country code (e.g., `results.IN.flatrate`). |
| `GET` | `/movie/{movie_id}/recommendations` | Personalized "If you liked this" movie recommendations. |
| `GET` | `/movie/{movie_id}/similar` | Movies with matching genres and keywords. |
| `GET` | `/movie/{movie_id}/release_dates` | Age certifications (PG-13, U/A, A) and theatrical/digital release dates per country. |
| `GET` | `/movie/{movie_id}/reviews` | User reviews written on TMDB. |
| `GET` | `/collection/{collection_id}` | All movies belonging to a franchise/collection. |

---

### E. TV Show, Season & Episode Details
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/tv/{series_id}` | Series overview, episode runtime, status, networks, and list of seasons. |
| `GET` | `/tv/{series_id}/aggregate_credits` | Full series cast across all seasons with total episode counts. |
| `GET` | `/tv/{series_id}/videos` | Series trailers and teasers. |
| `GET` | `/tv/{series_id}/watch/providers` | OTT streaming platforms per country. |
| `GET` | `/tv/{series_id}/recommendations` | Recommended similar TV series. |
| `GET` | `/tv/{series_id}/season/{season_number}` | All episodes, air dates, and stills for a specific season. |
| `GET` | `/tv/{series_id}/season/{season_number}/episode/{episode_number}` | Single episode synopsis, guest stars, runtime, and still image. |

---

### F. People (Actors & Directors)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/person/{person_id}` | Biography, birthday, birthplace, profile photo, and IMDb ID. |
| `GET` | `/person/{person_id}/combined_credits` | Complete filmography (both movies and TV shows) as cast and crew. |
| `GET` | `/person/{person_id}/images` | Portrait photos of the person. |
| `GET` | `/person/popular` | Trending/popular actors and directors. |

---

### G. OTT Watch Providers, Genres & Configuration
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/watch/providers/regions` | List of supported country codes (`IN`, `US`, `GB`, etc.). |
| `GET` | `/watch/providers/movie` | Official OTT provider IDs & logos for movies (`?watch_region=IN`). |
| `GET` | `/watch/providers/tv` | Official OTT provider IDs & logos for TV shows (`?watch_region=IN`). |
| `GET` | `/genre/movie/list` | Maps movie `genre_ids` (e.g., `28`) to names (`Action`). |
| `GET` | `/genre/tv/list` | Maps TV `genre_ids` to names. |
| `GET` | `/configuration` | Image CDN base URLs and valid poster/backdrop size arrays. |

---

## 4. Common HTTP Status Codes

| Status Code | TMDB Code | Meaning |
| :--- | :--- | :--- |
| `200` | `1` | Success |
| `401` | `7` / `3` | Invalid API key / missing Bearer token |
| `404` | `34` | Resource (movie/TV/person ID) not found |
| `429` | `25` | Rate limit exceeded — back off and retry |