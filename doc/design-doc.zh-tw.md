# SnowInfo — 日本雪場資訊網站：設計文件

更新日期：2026-12-07 · [English version](design-doc.en.md) · [實作計畫](plan.zh-tw.md)

## 概要

SnowInfo 是一個純前端的靜態網站，把日本各地的滑雪場資訊集中在一處。每個雪場顯示開放期間、雪況狀態、雪道地圖與簡介。不需要後端：雪場資料以 JSON 隨網站一起部署，即時天氣由瀏覽器直接呼叫 Open-Meteo 免費 API 取得。

### 目標

- 一個列表頁列出所有雪場，可依地區、縣市、雪況狀態篩選。
- 每個雪場一個詳細頁：開放期間、目前雪況、雪道地圖、簡介、官方連結。
- 清楚的狀態：**非雪季**、**尚未降雪**、**降雪中／積雪中**、**準備開場**、**營業中**、**雪季結束**。
- 簡單快速：靜態託管、免登入、無伺服器，首次載入 JS 小於 200 KB。
- 雙語介面：英文與繁體中文，雪場名稱同時顯示日文。

### 範圍：收錄哪些雪場（v1）

v1 收錄以下清單的聯集，重複者合併：

1. NAVITIME Japan Travel 滑雪／單板頁面上的所有雪場：<https://japantravel.navitime.com/zh-tw/area/jp/feature/skiSnowboard>
2. 北海道所有營運中的滑雪場。SnowJapan 統計 2026–27 雪季共 126 個（[來源](https://www.snowjapan.com/ski-areas-in-japan/hokkaido)）。
3. 日本其他地區的主要雪場（2026-12-08 加入，共 162 個）：至少 3 座纜車且垂直落差 300 公尺以上的滑雪場，再加上規模較小但知名的雪場，讓每個有滑雪場的地區都有收錄。確切規則見 `data/README.md`。

NAVITIME 的數量目前未知：該網站拒絕自動抓取，清單需人工抄錄（見實作計畫）。預估總數約 200–250 個雪場。

### 非目標（v1）

- 沒有後端、資料庫或使用者帳號。
- 不提供每條纜車、每條雪道的即時開關狀態。
- 不做訂票、纜車券或住宿。
- 不放廣告、不做付費訂閱（以符合 Open-Meteo 免費方案的非商業條款）。
- 不從瀏覽器抓取雪場官網（CORS 與使用條款都不允許）。

## 資料來源與策略

日本沒有公開且支援 CORS 的雪場營運狀態 API，因此網站結合三層資料：人工整理的靜態資料、Open-Meteo 即時天氣、以及一個小型的人工覆寫檔。靜態資料每季變動幾次；天氣每小時變動。

| 資料 | 來源 | 取得方式 | 更新頻率 |
| --- | --- | --- | --- |
| 名稱（日／英／繁中）、縣市、座標、標高、雪道與纜車數、簡介 | 以 NAVITIME 與 SnowJapan 清單決定範圍；細節取自雪場官網 | `public/data/resorts.json`，隨網站打包 | 每季一次 |
| 開放期間（預定開場與關閉日） | 雪場官方公告 | 同一檔案的 `season` 欄位 | 每季一次 |
| 積雪深度、近期降雪量、氣溫 | [Open-Meteo](https://open-meteo.com/) 預報 API 免費方案 | 瀏覽器直接 `fetch`，座標分批送出，快取於 `localStorage` 1 小時 | 每小時 |
| 官方確認狀態（「今天開場」、「延後開場」） | 雪場官方消息，人工輸入 | `public/data/status-overrides.json` | 依需要，透過 PR 更新 |
| 天氣警報（暴風雪、大雪、暴風） | [氣象廳](https://www.jma.go.jp/bosai/warning/)對雪場所在市町村發布的警報與特別警報 | 天氣排程寫入 `public/data/alerts.json`；檔案超過 6 小時就不顯示 | 每 3 小時 |
| 停止營業（「今日停止營業」、「纜車停駛」） | 雪場官方消息，人工輸入 | `public/data/closures.json`，註明適用的日期 | 依需要，透過 PR 更新 |
| 雪道地圖 | 官方雪道圖（圖片或 PDF）加上 OpenStreetMap 雪道資料 | `resorts.json` 內的連結；地圖上疊加 [OpenSnowMap](https://www.opensnowmap.org/) 雪道圖層 | 每季一次 |

資料規則：

- 每筆雪場資料都有 `sourceUrl` 與 `updatedAt`，並顯示在介面上。
- 天氣模型的積雪深度是該座標的估計值，不是實測雪底，介面標示「估計」。
- 官方雪道圖以連結呈現，除非雪場同意，否則不自行託管。OpenSnowMap 資料為 ODbL 授權，需標註來源。
- 雪場超過 200 個，人工覆寫只涵蓋較大的雪場，其餘依估計狀態顯示。

### Open-Meteo 免費方案（已決定採用）

網站使用 Open-Meteo 免費方案。條款內容截至 2026-12-07（[條款](https://open-meteo.com/en/terms)、[價格](https://open-meteo.com/en/pricing)）：

| 項目 | 免費方案 |
| --- | --- |
| 呼叫上限 | 每日少於 10,000 次、每小時 5,000 次、每分鐘 600 次；每月 300,000 次 |
| 計算方式 | 依 IP 位址與應用程式計算 |
| 用途 | 僅限非商業：不放廣告、不做訂閱。可接受捐款 |
| 授權 | CC BY 4.0：須標註來源，並註明對資料所做的修改 |
| API 金鑰 | 不需要 |
| 可用性 | 不保證 uptime |

對設計的影響：

- 頁尾顯示「Weather data by Open-Meteo.com (CC BY 4.0)」並附連結，註明雪況狀態由該資料推算。
- 呼叫由每位訪客的瀏覽器發出，上限是依訪客 IP 計算，不是整個網站共用。
- 座標每次最多 100 組，250 個雪場每位訪客每小時 3 次請求。
- 即使 Open-Meteo 以每個座標各算一次：每位訪客每小時 250 次，低於每小時 5,000 次。若改為由排程 GitHub Action 每小時統一抓取，每日 24 × 250 = 6,000 次，低於 10,000 次。

## 架構與技術選型

以 Vite + TypeScript + Preact 建置單頁應用，輸出靜態檔案。瀏覽器載入打包好的雪場 JSON，以少數幾次批次呼叫向 Open-Meteo 取得所有雪場天氣，合併人工覆寫資料，再在用戶端算出每個雪場的狀態。

```mermaid
flowchart LR
  subgraph Host["靜態主機（GitHub Pages）"]
    R["resorts.json<br/>名稱、雪季、地圖"]
    O["status-overrides.json<br/>人工官方狀態"]
  end
  subgraph Browser["瀏覽器（Preact SPA）"]
    L["載入雪場資料"]
    W["天氣用戶端<br/>批次呼叫、快取 1 小時"]
    C["computeStatus()"]
    U["介面：列表、地圖、詳細頁"]
  end
  subgraph Public["公開服務"]
    M["Open-Meteo API（免費方案）"]
    T["地圖服務<br/>OpenFreeMap 或 Google、國土地理院空照、<br/>地形圖磚、OpenSnowMap"]
  end
  R --> L
  L -- 座標 --> W
  W --> C
  O --> C
  C --> U
  M --> W
  T --> U
```

靜態主機只負責提供檔案；瀏覽器載入後，向公開服務取得天氣與地圖圖磚，並自行計算所有狀態。

| 層 | 選擇 | 理由 |
| --- | --- | --- |
| 建置 | Vite + TypeScript | 開發伺服器快、資料有型別、輸出靜態檔 |
| UI | Preact（約 4 KB）+ Preact Signals | 有元件與狀態管理，體積遠小於 React |
| 路由 | Hash router（`#/`、`#/resort/:id`） | 任何靜態主機都能用，不需重寫規則 |
| 地圖 | MapLibre GL 搭配 OpenFreeMap 向量地圖（liberty，深色模式用 dark；英文頁顯示英文地名，繁中頁顯示日文漢字地名，因圖磚沒有繁體中文名稱）；建置時設定金鑰（`VITE_GOOGLE_MAPS_KEY`）則改用 Google Map Tiles API 圖磚；每張地圖都可切換 標準／空照圖（國土地理院）／地形（Mapzen 地形圖磚的陰影），雪場頁另有 3D 切換；雪道與纜車以存檔的 OSM 資料繪製，沒有資料時用 OpenSnowMap 圖層；每個雪場一面依狀態上色的 HTML 旗子 | 免金鑰；地名語言與深淺色跟隨頁面；換底圖時旗子與雪道不變。MapLibre（gzip 後約 300 kB）只在顯示地圖時載入。縮小時旗子變小（不聚合）。OpenFreeMap 無法連線時改用國土地理院淡色地圖 |
| 樣式 | 純 CSS + CSS 變數，支援淺色／深色 | 不需要 CSS 框架 |
| 多語系 | 每種語言一個有型別的字典（`en`、`zh-TW`），位於 `src/i18n.ts` | 兩種語言不需要函式庫；缺少的字串會在型別檢查時失敗 |
| 測試 | Vitest 測狀態邏輯與資料驗證；Playwright 煙霧測試 | 狀態規則與資料品質是主要風險 |
| 部署 | GitHub Pages 或 Cloudflare Pages | 免費、push 即部署 |

也可以不用框架（純 TS + Web Components），但列表篩選、詳細頁與語言切換用小元件比較好維護。

### 專案結構

```
snowinfo/
  public/
    data/
      resorts.json           # 人工整理的靜態資料
      status-overrides.json  # 人工官方狀態
    trailmaps/               # 僅放允許託管的雪道圖
  scripts/
    validate-data.ts         # schema、重複、座標檢查（CI）
  src/
    main.tsx                 # 入口、路由
    types.ts                 # Resort、Conditions、SnowStatus
    data/
      loadResorts.ts
      weather.ts             # Open-Meteo 用戶端、分批與快取
      status.ts              # computeStatus()
    pages/
      ResortList.tsx
      ResortDetail.tsx
    components/
      ResortCard.tsx  StatusBadge.tsx  Filters.tsx
      ResortMap.tsx   TrailMap.tsx     LangSwitch.tsx
      Attribution.tsx
    i18n/  en.json  zh-TW.json
    styles/  base.css
  index.html
```

## 資料模型與雪況判斷

整個應用由三個型別支撐：`Resort`（靜態）、`Conditions`（天氣）、`SnowStatus`（計算結果）。純函式 `computeStatus()` 把它們轉成使用者看到的狀態標籤。

```ts
type Region = 'hokkaido' | 'tohoku' | 'kanto' | 'chubu' | 'kansai' | 'chugoku' | 'shikoku' | 'kyushu';

interface Resort {
  id: string;                       // 'niseko-grand-hirafu'
  name: { ja: string; en: string; zhTW: string };
  region: Region;
  prefecture: string;               // 'Hokkaido'
  subRegion?: string;               // 後志、上川…
  location: { lat: number; lon: number };
  elevation?: { base?: number; top?: number };   // 公尺
  stats?: { runs?: number; lifts?: number; longestRunKm?: number };
  season: { plannedOpen: string; plannedClose: string };  // ISO 日期
  intro?: { en: string; zhTW: string };
  factsSource?: string[];          // official pages the intro and stats come from
  trailMap?: { imageUrl?: string; pdfUrl?: string; officialPage: string };
  website: string;
  listedOn: ('navitime' | 'snowjapan-hokkaido' | 'japan-main')[];   // 收錄依據
  sourceUrl: string;
  updatedAt: string;
}

interface Conditions {
  snowDepthCm: number;     // 估計值，雪場座標處
  snowfall7dCm: number;    // 過去 7 日累計
  tempC: number;
  fetchedAt: string;
}

type SnowStatus =
  | 'off_season' | 'no_snow' | 'base_building'
  | 'ready_to_open' | 'open' | 'season_ended';

interface StatusOverride {
  resortId: string;
  status: SnowStatus;
  note?: { en: string; zhTW: string };  // '開場延至 12/20'
  sourceUrl: string;
  updatedAt: string;
}
```

小型地方雪場常常沒有公開標高、雪道數或雪道圖，因此這些欄位為選填，介面會隱藏空白區塊。

### 狀態規則

`computeStatus(resort, conditions, override, today)` 由上而下檢查，第一個符合即回傳。人工覆寫一律優先並標示「官方」，其他狀態皆標示「估計」。

| 順序 | 狀態 | 規則 | 標籤顏色 |
| --- | --- | --- | --- |
| 1 | （人工覆寫） | 有覆寫資料且未超過 7 天 | 覆寫的狀態，標示「官方」 |
| 2 | 雪季結束 | 今天晚於 `plannedClose` | 灰 |
| 3 | 營業中 | 今天在 `plannedOpen` 與 `plannedClose` 之間，且積雪 ≥ 30 cm | 綠 |
| 4 | 準備開場 | 距 `plannedOpen` 14 天內，且積雪 ≥ 30 cm | 青 |
| 5 | 降雪中／積雪中 | 積雪 ≥ 5 cm，或 7 日降雪 ≥ 10 cm（且不符合規則 3–4） | 藍 |
| 6 | 尚未降雪 | 距 `plannedOpen` 45 天內且積雪 < 5 cm | 琥珀 |
| 7 | 非雪季 | 其他情況 | 灰 |

本季未營業的雪場一律為「非雪季」。無法取得天氣時退回僅用雪季日期：雪季中為「營業中」，開場前 14 天內為「準備開場」，其餘為「非雪季」或「雪季結束」。雪季日期未定時只看積雪：有積雪為「降雪中／積雪中」，11–4 月無雪為「尚未降雪」，其餘為「非雪季」。

門檻值（5 cm、30 cm、14 天、45 天）放在同一個設定物件，調整時不必改規則。每個門檻都有單元測試。

### 天氣呼叫

Open-Meteo 接受以逗號分隔的 `latitude`、`longitude` 清單。用戶端把雪場切成每批最多 100 個，請求過去 7 天、今天與未來 3 天的每小時 `snow_depth` 與每日 `snowfall_sum`，合併後快取於 `localStorage` 1 小時。GitHub 排程工作流程每 3 小時把同樣的資料存到 `public/data/conditions.json`，並把每個雪場每天一列寫進 `data/history/YYYY-MM.csv`。網站先讀這個檔案，超過 4 小時才直接呼叫 Open-Meteo（見 `data/README.md`）。呼叫失敗或超過 8 秒時頁面仍以開放日期顯示狀態，並提示「天氣資料暫時無法取得」。

雪場頁面另向 Open-Meteo 歷史資料（ERA5）請求每日降雪、氣溫與每小時積雪深度：過去 3 季各季的 11 月 1 日至 3 月 31 日（三次請求，快取 30 天），以及本季自 10 月 1 日起的資料（快取 1 天）。2 月 29 日略去，讓各季逐日對齊。「積雪足以開場」採用狀態規則的 30 cm，且須連續 3 天。這些都是模型對網格的估計，不是雪場紀錄，頁面上也如此說明。

## 頁面與介面

網站有三個頁面：首頁、附地圖的雪場列表，以及雪場詳細頁。皆以行動裝置優先。主題預設跟隨系統，讀者可在頁首選擇淺色或深色，選擇會被記住。

### 首頁（`#/`）

- 標題、搜尋框（送出後開啟帶有關鍵字的列表），以及「瀏覽所有雪場」與「查看營業中雪場」按鈕。
- 即時數字：營業中、滑雪場總數、最深積雪、天氣更新時間（日本時間）。
- 積雪最深的 6 個雪場、以旗子標示所有雪場的地圖、各地區連結、資料來源說明與原始資料下載連結。
- 首頁上線前分享的連結（`#/?q=…`）會開啟列表，並改寫為 `#/resorts?q=…`。

### 雪場列表（`#/resorts`）

- 頁首：網站名稱、首頁／雪場列表分頁、主題切換（跟隨系統／淺色／深色）、語言切換（EN／繁中）。
- 篩選列上方的總覽：在符合搜尋與地點篩選的雪場中，有幾個營業中，並以長條顯示比例（狀態標籤不影響這個數字，所以總數一直是該地區的雪場數）；天氣與雪場清單的最後更新時間（日本時間）；以及原始資料下載連結（resorts.json、conditions.json、雪場 CSV 與每日紀錄 CSV）。
- 篩選：地區、都道府縣、市町村（顯示雪場數，並依所選地區與都道府縣縮小範圍）、狀態（多選），可用英文、日文或繁體中文搜尋。篩選條件寫在 URL，方便分享。手機上下拉選單收進「篩選」按鈕（顯示已套用數量），狀態標籤改為可左右滑動的一列。
  - 搜尋框輸入時會提示雪場名稱，並有一鍵清除按鈕。
  - 每個狀態標籤顯示在其他篩選條件下會有幾個雪場；數量為 0 的標籤以虛線、淡色顯示。
  - 若符合其他篩選條件的雪場中有天氣警報或停止營業，會出現紅色橫幅顯示數量，並可按「只看這些雪場」（URL 為 `alerts=1`）。
  - 已套用的篩選以可移除的標籤列在狀態標籤下方，並有「全部清除」。清除時保留排序與列表／地圖檢視，因為它們只是排列結果，不是縮小範圍。
- 排序：狀態（營業中優先）、積雪、名稱、預定開場日。
- 地圖開啟時以日本本島為中心；只有在設定地點篩選（搜尋、地區、都道府縣或市町村）時才縮放到結果，切換狀態標籤不會移動地圖。
- 寬螢幕（960 px 以上）：左側為全日本地圖，捲動卡片時固定不動；每個顯示中的雪場一面依狀態上色的旗子，附顏色圖例，點開可看狀態、積雪與連結。窄螢幕改為列表／地圖切換，地圖自動縮放到顯示中的雪場。卡片每次顯示 60 張並提供「顯示更多」；天氣資料到達前先以佔位卡片保留空間，避免狀態改變時卡片跳動。
- 卡片內容：名稱（英文或繁中，下方顯示日文）、縣市、狀態標籤、最嚴重的一則警報（特別警報與停止營業為紅色，警報與部分設施暫停為琥珀色，並顯示「另有 N 則」）、估計積雪與開場所需深度的小長條、預定雪季日期。

### 雪場詳細頁（`#/resort/:id`）

寬螢幕（1024 px 以上）時，雪季、纜車票價、交通方式與連結放在右側欄。

| 區塊 | 內容 |
| --- | --- |
| 標題 | 三語名稱、縣市、狀態標籤（「官方」或「估計」），已知官網時顯示「前往官方網站」按鈕；下方列出目前所有天氣警報與停止營業公告（最嚴重的在前），附發布時間與氣象廳或官方公告連結 |
| 雪季 | 預定開場／關閉日、倒數天數 |
| 目前雪況 | 估計積雪、7 日降雪、未來 3 日預報降雪、氣溫；積雪與開場所需約 30 cm 的比較長條；每日降雪圖（過去 7 日、今天、未來 3 日）；資料時間 |
| 天氣與預報 | 目前天氣。**雪季一覽**：先用一兩句白話說明，再以三格呈現：開場（預定日期與倒數、本季模型積雪達 30 cm 的日期或往年通常的日期，以及過去 3 季各自的日期）、雪季長度（預定天數，以及 11 月至 3 月平均每季積雪 30 cm 以上的天數）、11 月 1 日起降雪與過去 3 季同日比較。接著是過去與未來 14 天與常年比較，以及 **11 月至 3 月圖表**：本季、過去 3 季各季與 10 季常年平均各一條線，可篩選顯示項目（季累積降雪、每週降雪、積雪深度、氣溫）、雪季與月份，並可切換為月份表格。14 天降雪與氣溫圖上方各有一句重點摘要。所有圖表都有跟隨游標、點選或方向鍵的數值讀數 |
| 雪道地圖 | 官方雪道圖（可放大）或官方 PDF 連結；下方為 MapLibre 地圖，畫出 OpenStreetMap 的雪道（依難度上色：綠色初級、紅色中級、黑色上級）與纜車，由 `npm run pistes` 依雪場存檔，附圖例、標準／空照圖／地形切換與 3D 切換；沒有存檔的雪場改用 OpenSnowMap 圖層。觸控螢幕上，點一下地圖前單指滑動會捲動頁面 |
| 即時影像 | 雪場官方即時影像頁面的連結（有的話；在新分頁開啟，不嵌入） |
| 雪道介紹 | 取自官方雪道介紹：每條雪道的難度（初級、中級、高級、專家級）、長度、最大與平均坡度及簡短特色；摘要（條數、最長、最陡）與難度比例長條。超過 10 條時先收合。沒有官方清單的雪場改列 OpenStreetMap 上有名稱的雪道，長度依地圖路線量測 |
| 簡介 | 介紹、山腳與山頂標高、垂直落差、雪道數、纜車數、最長雪道（各項有資料時才顯示）；附上資料來源的官網連結 |
| 纜車票價 | 主要票種的價格表（成人、兒童、長者，只顯示有資料的欄）、票價所屬雪季；若是前一季或官網未註明則提醒；年齡區分等備註；以及前往官方票價頁面的按鈕 |
| 交通方式 | 取自官方交通頁面：開車、電車與巴士、從機場出發、停車場；每個雪場都有「在 Google 地圖規劃路線」連結 |
| 連結 | 官網、資料來源、最後檢查日期，以及官網詳細資料的確認日期 |

### 手機與平板

- 可安裝到主畫面：Android 用 web app manifest 與圖示，iOS 用 Apple touch icon 與狀態列設定。
- `viewport-fit=cover` 並為瀏海保留安全邊距；表單欄位 16 px，避免 iOS Safari 聚焦時放大；觸控目標約 44 px。
- 長頁面會出現「回到頂端」按鈕。

### 設計原則

- 每種狀態一個代表色，只用在標籤與地圖點。
- 系統字型，日文／中文後備字型為 `"Noto Sans JP", "Noto Sans TC"`。
- 除雪道圖外不放圖片，頁面保持輕量。
- 每個數字都標明單位，以及是「官方」還是「估計」。
- 頁尾標註 Open-Meteo、OpenStreetMap、OpenSnowMap 來源。

## 部署、里程碑與風險

每次 push 到 `main`，GitHub Actions 先跑 `validate-data`，通過後執行 `vite build` 並發佈到 GitHub Pages（或 Cloudflare Pages）。資料修改與程式碼走同一個 PR 流程。里程碑見 [plan.zh-tw.md](plan.zh-tw.md)。

### 風險

| 風險 | 影響 | 緩解方式 |
| --- | --- | --- |
| 200+ 個雪場的資料蒐集 | 最大的單一工作量，拖慢上線 | 必填欄位精簡；選填欄位逐步補齊；分北海道與 NAVITIME 兩批 |
| 模型積雪與實際雪底有落差 | 門檻附近狀態可能錯誤 | 標示「估計」；主要雪場人工覆寫；附官方連結 |
| 開場日異動（延後） | 可能顯示「營業中」但實際未開 | 覆寫檔；每筆顯示 `updatedAt` |
| Open-Meteo 上限或停機（不保證 uptime） | 天氣無法載入 | 每次造訪 3 次分批呼叫、1 小時快取；退回僅用開放日期判斷 |
| 違反非商業條款 | 不能再用免費方案 | 不放廣告、不做訂閱；任何營利化前重新評估 |
| 雪道圖著作權 | 不能自行託管圖片 | 連結官方圖；使用 OpenSnowMap 並標註來源 |
| 小型雪場停業或停季 | 資料過時 | 每年雪季前檢查 SnowJapan「本季未營業雪場」清單 |

### 待決問題

- [ ] NAVITIME 網站擋自動抓取，由誰人工抄錄雪場清單？
- [ ] 雪季期間由誰維護 `status-overrides.json`、多久更新一次？
- [ ] 之後是否加入日文介面？

已決定：採用 Open-Meteo 免費方案（2026-12-07）。v1 範圍為 NAVITIME 清單加上北海道所有雪場；2026-12-08 擴大為全日本的主要雪場。
