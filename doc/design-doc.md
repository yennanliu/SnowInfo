# SnowInfo — Japan Ski Resort Info Site: Design Doc

As of 2026-12-07 · Live version: [Claude Doc](https://claude.ai/artifact/9na5fCLGeE9vhfncQtmEdf)

- [English](#overview)
- [繁體中文版（zh-TW）](#繁體中文版zh-tw)

## Overview

SnowInfo is a static, frontend-only website for browsing Japan's ski resorts in one place. For each resort it shows the season dates, a snow-condition status, the trail map and a short introduction. It needs no backend: resort data ships as JSON with the site, and live weather comes straight from a free public API in the browser.

### Goals

- One page that lists every covered resort, filterable by region, prefecture and snow status.
- A detail page per resort: season dates, current snow status, trail map, basic intro, official links.
- A clear status for each resort: **Off-season**, **No snow yet**, **Snowing / base building**, **Ready to open**, **Open**, **Season ended**.
- Fast and simple: static hosting, no login, no server, first load under 200 KB of JS.
- Bilingual UI: English and Traditional Chinese (zh-TW), with resort names also shown in Japanese.

### Non-goals (v1)

- No backend, database or user accounts.
- No lift-by-lift or run-by-run live open/closed status.
- No booking, lift tickets or accommodation.
- No scraping of resort websites from the browser (CORS and terms of use rule it out).

## Data sources and data strategy

Japan has no public, CORS-enabled API for ski resort operating status, so the site combines three layers: a curated static dataset, live weather from a public API, and a small manual override file. Static data changes a few times a season; weather changes hourly.

| Data | Source | How the site gets it | Update frequency |
| --- | --- | --- | --- |
| Name (JA/EN/zh-TW), prefecture, coordinates, elevation, number of runs and lifts, intro | Curated by us from official resort sites | `public/data/resorts.json`, bundled with the site | Once a season |
| Season dates (planned opening and closing) | Official resort announcements | Same file, `season` field | Once a season, when resorts announce |
| Snow depth, recent snowfall, temperature | [Open-Meteo](https://open-meteo.com/) forecast API (free, no key, CORS-enabled) | `fetch` from the browser, many coordinates in one request, cached in `localStorage` for 1 hour | Hourly |
| Confirmed status ("opened today", "delayed") | Official resort news, entered by hand | `public/data/status-overrides.json` | As needed, by a pull request |
| Trail map | Official trail map image or PDF, plus OpenStreetMap piste data | Link or image URL in `resorts.json`; piste overlay tiles from [OpenSnowMap](https://www.opensnowmap.org/) on the map | Once a season |

Rules for the data:

- Every resort record carries a `sourceUrl` and an `updatedAt` date, shown in the UI.
- Weather-model snow depth is an estimate for the resort's coordinates, not a measured base. The UI labels it "estimated".
- Official trail maps are linked, not rehosted, unless the resort allows it. OpenSnowMap data is ODbL and needs attribution.
- v1 covers about 50 major resorts (Hokkaido, Tohoku, Nagano, Niigata, Gunma and others); the schema scales to all of Japan's several hundred ski areas.

## Architecture and tech stack

The app is a single-page app built with Vite, TypeScript and Preact, served as static files. The browser loads the bundled resort JSON, fetches weather for all resorts in one Open-Meteo call, merges in manual overrides, and computes each resort's status on the client.

```mermaid
flowchart LR
  subgraph Host["Static host (GitHub Pages)"]
    R["resorts.json<br/>names, seasons, maps"]
    O["status-overrides.json<br/>official status by hand"]
  end
  subgraph Browser["Browser (Preact SPA)"]
    L["Load resort data"]
    W["Weather client<br/>1 batched call, 1 h cache"]
    C["computeStatus()"]
    U["UI: list, map, detail"]
  end
  subgraph Public["Public services"]
    M["Open-Meteo API"]
    T["Map tile servers<br/>OSM + OpenSnowMap"]
  end
  R --> L
  L -- coordinates --> W
  W --> C
  O --> C
  C --> U
  M --> W
  T --> U
```

The static host only serves files; the browser loads them, pulls weather and map tiles from public services, and computes every status itself.

| Layer | Choice | Why |
| --- | --- | --- |
| Build | Vite + TypeScript | Fast dev server, typed data model, static output |
| UI | Preact (about 4 KB) + Preact Signals | Components and state without React's size; plain JSX |
| Routing | Hash router (`#/`, `#/resort/:id`) | Works on any static host with no rewrite rules |
| Map | Leaflet + OSM base tiles + OpenSnowMap piste overlay | Light, no API key, shows runs and lifts |
| Styling | Plain CSS with custom properties, light and dark themes | No CSS framework to learn or ship |
| i18n | One JSON dictionary per language (`en`, `zh-TW`) | Two languages do not need a library |
| Tests | Vitest for status logic; Playwright smoke test | Status rules are the only real logic |
| Hosting | GitHub Pages or Cloudflare Pages | Free, deploy on push |

A framework-free version (vanilla TS + Web Components) is possible, but list filtering, a detail view and language switching are easier to keep tidy with small components.

### Project structure

```
snowinfo/
  public/
    data/
      resorts.json           # curated static data
      status-overrides.json  # manual official status
    trailmaps/               # only maps we may host
  src/
    main.tsx                 # app entry, router
    types.ts                 # Resort, Conditions, SnowStatus
    data/
      loadResorts.ts
      weather.ts             # Open-Meteo client + cache
      status.ts              # computeStatus()
    pages/
      ResortList.tsx
      ResortDetail.tsx
    components/
      ResortCard.tsx  StatusBadge.tsx  Filters.tsx
      ResortMap.tsx   TrailMap.tsx     LangSwitch.tsx
    i18n/  en.json  zh-TW.json
    styles/  base.css
  index.html
```

## Data model and snow status logic

Three TypeScript types carry the whole app: `Resort` (static), `Conditions` (weather) and `SnowStatus` (computed). One pure function, `computeStatus()`, turns them into the badge the user sees.

```ts
type Region = 'hokkaido' | 'tohoku' | 'kanto' | 'chubu' | 'kansai' | 'chugoku' | 'shikoku' | 'kyushu';

interface Resort {
  id: string;                       // 'niseko-grand-hirafu'
  name: { ja: string; en: string; zhTW: string };
  region: Region;
  prefecture: string;               // 'Hokkaido'
  location: { lat: number; lon: number };
  elevation: { base: number; top: number };   // metres
  stats: { runs: number; lifts: number; longestRunKm?: number };
  season: { plannedOpen: string; plannedClose: string };  // ISO dates
  intro: { en: string; zhTW: string };
  trailMap: { imageUrl?: string; pdfUrl?: string; officialPage: string };
  website: string;
  sourceUrl: string;
  updatedAt: string;
}

interface Conditions {
  snowDepthCm: number;     // estimated, at the resort's coordinates
  snowfall7dCm: number;    // sum of the last 7 days
  tempC: number;
  fetchedAt: string;
}

type SnowStatus =
  | 'off_season' | 'no_snow' | 'base_building'
  | 'ready_to_open' | 'open' | 'season_ended';

interface StatusOverride {
  resortId: string;
  status: SnowStatus;
  note?: { en: string; zhTW: string };  // 'Opening delayed to Dec 20'
  sourceUrl: string;
  updatedAt: string;
}
```

### Status rules

`computeStatus(resort, conditions, override, today)` checks the rules top to bottom and returns the first match. A manual override always wins and shows as "Official"; every other status shows as "Estimated".

| Order | Status | Rule | Badge |
| --- | --- | --- | --- |
| 1 | (override) | An override exists and is under 7 days old | Override's status, marked "Official" |
| 2 | Season ended | Today is after `plannedClose` | Grey |
| 3 | Open | Today is between `plannedOpen` and `plannedClose`, and snow depth is at least 30 cm | Green |
| 4 | Ready to open | Today is within 14 days before `plannedOpen` and snow depth is at least 30 cm | Teal |
| 5 | Snowing / base building | Snow depth is 5 to 29 cm, or 7-day snowfall is at least 10 cm | Blue |
| 6 | No snow yet | Within 45 days of `plannedOpen` and snow depth under 5 cm | Amber |
| 7 | Off-season | Anything else | Grey |

The 5 cm, 30 cm, 14-day and 45-day thresholds live in one config object, so they can be tuned without touching the rules. Each threshold gets a unit test.

### Weather call

One request covers all resorts: Open-Meteo accepts comma-separated `latitude` and `longitude` lists. The app asks for hourly `snow_depth` and daily `snowfall_sum` for the past 7 days, then caches the result in `localStorage` for 1 hour. If the call fails, the page still renders with season-date status only and a "weather unavailable" note.

## Pages and UI

The site has two pages: a resort list with a map, and a resort detail page. Both are mobile-first and work in light and dark themes.

### Resort list (`#/`)

- Header: site name, language switch (EN / 繁中), "Last updated" time for weather.
- Filters: region, prefecture, status (multi-select chips), search by name in any language. Filters are kept in the URL query so a view can be shared.
- Sort: status (open first), snow depth, name, planned opening date.
- List / Map toggle. List = cards; Map = Leaflet map of Japan with a dot per resort, coloured by status.
- Card content: name (EN or zh-TW, with Japanese below), prefecture, status badge, estimated snow depth, planned opening date.

### Resort detail (`#/resort/:id`)

| Block | Content |
| --- | --- |
| Hero | Name in three languages, prefecture, status badge with "Official" or "Estimated" label |
| Season | Planned opening and closing dates, days until opening or closing |
| Snow now | Estimated snow depth, 7-day snowfall, temperature, last-fetched time |
| Trail map | Official trail map image (tap to zoom) or a link to the official PDF; below it, a Leaflet map with the OpenSnowMap piste overlay centred on the resort |
| About | Short intro, elevation (base to top), runs, lifts, longest run |
| Links | Official website, source of the data, date last checked |

### Design principles

- One accent colour per status, used only on the badge and map dot.
- System font stack with a Japanese fallback (`"Noto Sans JP", "Noto Sans TC"`).
- No images other than trail maps; the page stays light.
- Every number shows its unit and whether it is official or estimated.

## Deployment, milestones and risks

The site deploys to GitHub Pages (or Cloudflare Pages) on every push to `main`: `vite build` outputs `dist/`, and a GitHub Actions workflow publishes it. Data changes go through the same pull-request flow as code.

### Milestones

1. **M1 — Skeleton (week 1):** Vite + Preact + TS setup, types, `resorts.json` with 10 resorts, list page, deploy pipeline.
2. **M2 — Live snow (week 2):** Open-Meteo client with cache, `computeStatus()` with unit tests, status badges and filters.
3. **M3 — Detail and maps (week 3):** detail page, Leaflet map with OpenSnowMap overlay, trail map viewer.
4. **M4 — Content and i18n (week 4):** 50 resorts, EN and zh-TW text, status overrides file, accessibility and Lighthouse pass.
5. **Later (optional):** a scheduled GitHub Action that refreshes `conditions.json` daily, so the browser makes no weather call; still no server.

### Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Model snow depth differs from the real base | Status can be wrong near the thresholds | Label as "Estimated"; manual overrides for major resorts; link to the official page |
| Season dates change (late openings) | "Open" shown for a resort that is closed | Overrides file; `updatedAt` shown on every record |
| Open-Meteo rate limits or terms | Weather stops loading | One batched call per visit, 1-hour cache; fallback to season-only status |
| Trail map copyright | Cannot rehost images | Link to official maps; use OpenSnowMap overlay with attribution |
| Keeping 50+ resorts current | Stale data | One JSON schema validated in CI; a yearly pre-season data review |

### Open questions

- [ ] Confirm Open-Meteo's free-tier terms fit this site (non-commercial, call volume).
- [ ] Which 50 resorts go into v1?
- [ ] Who maintains `status-overrides.json` during the season, and how often?
- [ ] Do we want a third language (Japanese UI) later?

## 繁體中文版（zh-TW）

### 概要

SnowInfo 是一個純前端的靜態網站，把日本各地的滑雪場資訊集中在一處。每個雪場顯示開放期間、雪況狀態、雪道地圖與簡介。不需要後端：雪場資料以 JSON 隨網站一起部署，即時天氣由瀏覽器直接呼叫免費的公開 API 取得。

**目標**

- 一個列表頁列出所有雪場，可依地區、縣市、雪況狀態篩選。
- 每個雪場一個詳細頁：開放期間、目前雪況、雪道地圖、簡介、官方連結。
- 清楚的狀態：**非雪季**、**尚未降雪**、**降雪中／積雪中**、**準備開場**、**營業中**、**雪季結束**。
- 簡單快速：靜態託管、免登入、無伺服器，首次載入 JS 小於 200 KB。
- 雙語介面：英文與繁體中文，雪場名稱同時顯示日文。

**非目標（v1）**

- 沒有後端、資料庫或使用者帳號。
- 不提供每條纜車、每條雪道的即時開關狀態。
- 不做訂票、纜車券或住宿。
- 不從瀏覽器抓取雪場官網（CORS 與使用條款都不允許）。

### 資料來源與策略

日本沒有公開且支援 CORS 的雪場營運狀態 API，因此網站結合三層資料：人工整理的靜態資料、公開 API 的即時天氣、以及一個小型的人工覆寫檔。

| 資料 | 來源 | 取得方式 | 更新頻率 |
| --- | --- | --- | --- |
| 名稱（日／英／繁中）、縣市、座標、標高、雪道與纜車數、簡介 | 由我們從雪場官網整理 | `public/data/resorts.json`，隨網站打包 | 每季一次 |
| 開放期間（預定開場與關閉日） | 雪場官方公告 | 同一檔案的 `season` 欄位 | 每季一次 |
| 積雪深度、近期降雪量、氣溫 | [Open-Meteo](https://open-meteo.com/) 預報 API（免費、免金鑰、支援 CORS） | 瀏覽器直接 `fetch`，一次請求帶多組座標，快取於 `localStorage` 1 小時 | 每小時 |
| 官方確認狀態（「今天開場」、「延後開場」） | 雪場官方消息，人工輸入 | `public/data/status-overrides.json` | 依需要，透過 PR 更新 |
| 雪道地圖 | 官方雪道圖（圖片或 PDF）加上 OpenStreetMap 雪道資料 | `resorts.json` 內的連結；地圖上疊加 [OpenSnowMap](https://www.opensnowmap.org/) 雪道圖層 | 每季一次 |

- 每筆雪場資料都有 `sourceUrl` 與 `updatedAt`，並顯示在介面上。
- 天氣模型的積雪深度是該座標的估計值，不是實測雪底，介面標示「估計」。
- 官方雪道圖以連結呈現，除非雪場同意，否則不自行託管。OpenSnowMap 資料為 ODbL 授權，需標註來源。
- v1 收錄約 50 個主要雪場（北海道、東北、長野、新潟、群馬等）；schema 可擴充至全日本數百個雪場。

### 架構與技術選型

以 Vite + TypeScript + Preact 建置單頁應用，輸出靜態檔案。瀏覽器載入打包好的雪場 JSON，以一次 Open-Meteo 呼叫取得所有雪場天氣，合併人工覆寫資料，再在用戶端算出每個雪場的狀態（架構圖見英文版）。

| 層 | 選擇 | 理由 |
| --- | --- | --- |
| 建置 | Vite + TypeScript | 開發伺服器快、資料有型別、輸出靜態檔 |
| UI | Preact（約 4 KB）+ Preact Signals | 有元件與狀態管理，體積遠小於 React |
| 路由 | Hash router（`#/`、`#/resort/:id`） | 任何靜態主機都能用，不需重寫規則 |
| 地圖 | Leaflet + OSM 底圖 + OpenSnowMap 雪道圖層 | 輕量、免金鑰，顯示雪道與纜車 |
| 樣式 | 純 CSS + CSS 變數，支援淺色／深色 | 不需要 CSS 框架 |
| 多語系 | 每種語言一個 JSON 字典（`en`、`zh-TW`） | 兩種語言不需要函式庫 |
| 測試 | Vitest 測狀態邏輯；Playwright 煙霧測試 | 狀態規則是唯一真正的邏輯 |
| 部署 | GitHub Pages 或 Cloudflare Pages | 免費、push 即部署 |

也可以不用框架（純 TS + Web Components），但列表篩選、詳細頁與語言切換用小元件比較好維護。專案結構同英文版。

### 資料模型與雪況判斷

整個應用由三個型別支撐：`Resort`（靜態）、`Conditions`（天氣）、`SnowStatus`（計算結果）。純函式 `computeStatus()` 把它們轉成使用者看到的狀態標籤（型別定義見英文版）。依序檢查、第一個符合即回傳；人工覆寫優先且標示「官方」，其他皆標示「估計」。

| 順序 | 狀態 | 規則 |
| --- | --- | --- |
| 1 | （人工覆寫） | 有覆寫資料且未超過 7 天 |
| 2 | 雪季結束 | 今天晚於 `plannedClose` |
| 3 | 營業中 | 今天在 `plannedOpen` 與 `plannedClose` 之間，且積雪 ≥ 30 cm |
| 4 | 準備開場 | 距 `plannedOpen` 14 天內，且積雪 ≥ 30 cm |
| 5 | 降雪中／積雪中 | 積雪 5–29 cm，或 7 日降雪 ≥ 10 cm |
| 6 | 尚未降雪 | 距 `plannedOpen` 45 天內且積雪 < 5 cm |
| 7 | 非雪季 | 其他情況 |

門檻值（5 cm、30 cm、14 天、45 天）放在同一個設定物件，每個門檻都有單元測試。天氣 API 一次請求涵蓋所有雪場，失敗時頁面仍以開放日期顯示狀態，並提示「天氣資料暫時無法取得」。

### 頁面與介面

**雪場列表（`#/`）**：語言切換、天氣更新時間；依地區、縣市、狀態篩選，可用任一語言搜尋，篩選條件寫在 URL 方便分享；依狀態、積雪、名稱、開場日排序；列表／地圖切換，地圖上每個雪場一個依狀態上色的點。

**雪場詳細頁（`#/resort/:id`）**：

| 區塊 | 內容 |
| --- | --- |
| 標題 | 三語名稱、縣市、狀態標籤（「官方」或「估計」） |
| 雪季 | 預定開場／關閉日、倒數天數 |
| 目前雪況 | 估計積雪、7 日降雪、氣溫、資料時間 |
| 雪道地圖 | 官方雪道圖（可放大）或官方 PDF 連結；下方為疊加 OpenSnowMap 的 Leaflet 地圖 |
| 簡介 | 介紹、標高、雪道數、纜車數、最長雪道 |
| 連結 | 官網、資料來源、最後檢查日期 |

設計原則：每種狀態一個代表色，只用在標籤與地圖點；系統字型搭配 Noto Sans JP／TC；除雪道圖外不放圖片；每個數字都標明單位與「官方／估計」。

### 部署、里程碑與風險

每次 push 到 `main`，GitHub Actions 執行 `vite build` 並發佈到 GitHub Pages（或 Cloudflare Pages）。資料修改與程式碼走同一個 PR 流程。

1. **M1 — 骨架（第 1 週）：** 專案初始化、型別、10 個雪場資料、列表頁、部署流程。
2. **M2 — 即時雪況（第 2 週）：** Open-Meteo 用戶端與快取、`computeStatus()` 與單元測試、狀態標籤與篩選。
3. **M3 — 詳細頁與地圖（第 3 週）：** 詳細頁、Leaflet + OpenSnowMap、雪道圖檢視器。
4. **M4 — 內容與多語系（第 4 週）：** 50 個雪場、英／繁中文案、人工覆寫檔、無障礙與 Lighthouse 檢查。
5. **之後（選配）：** 排程的 GitHub Action 每日產生 `conditions.json`，瀏覽器不再呼叫天氣 API；仍然沒有伺服器。

| 風險 | 影響 | 緩解方式 |
| --- | --- | --- |
| 模型積雪與實際雪底有落差 | 門檻附近狀態可能錯誤 | 標示「估計」；主要雪場人工覆寫；附官方連結 |
| 開場日異動（延後） | 可能顯示「營業中」但實際未開 | 覆寫檔；每筆顯示 `updatedAt` |
| Open-Meteo 限流或條款 | 天氣無法載入 | 每次造訪一次批次請求、1 小時快取；退回僅用開放日期判斷 |
| 雪道圖著作權 | 不能自行託管圖片 | 連結官方圖；使用 OpenSnowMap 並標註來源 |
| 維護 50+ 雪場資料 | 資料過時 | CI 驗證 JSON schema；每年雪季前全面檢查 |

**待決問題**

- [ ] 確認 Open-Meteo 免費方案條款（非商業用途、呼叫量）是否適用。
- [ ] v1 收錄哪 50 個雪場？
- [ ] 雪季期間由誰維護 `status-overrides.json`、多久更新一次？
- [ ] 之後是否加入日文介面？
