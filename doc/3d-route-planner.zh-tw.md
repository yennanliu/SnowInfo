# SnowInfo：3D 雪場與路線規劃（設計筆記）

[English](3d-route-planner.en.md)

2026 年 12 月 22 日撰寫。這是一份設計筆記，不是排了日期的計畫，文中的功能都還沒做。

本文看 Snow Compass 的兩個頁面，整理出用我們現有的程式與資料，要怎麼做出類似的功能：

- 雪場列表：<https://snowcompass.app/zh-tw/resorts>
- 雪場 3D 頁：<https://snowcompass.app/zh-tw/resorts/hakuba-iwatake/3d>

我們參考的是做法，不使用對方的程式碼、文字、照片或設計。

## 一、這兩個頁面做了什麼

### 雪場列表（`/resorts`）

| 功能 | 說明 | 我們現在 |
|---|---|---|
| 列表／地圖切換 | 同一份清單的兩種檢視 | 有。`filters.view`，寬螢幕時地圖在清單旁邊（`src/pages/ResortList.tsx`） |
| 名稱搜尋 | 一個搜尋框 | 有（`SearchBox`） |
| 國家分頁 | 全部、日本、韓國、紐西蘭、澳洲、中國 | 我們只做日本；地區篩選（`filters.regions`）是同樣的概念，往下一層 |
| 「3D 路線規劃」專區 | 八個精選雪場，有照片、名稱、地區與「N 條推薦路線」，並連到全部 25 座 | 沒有 |
| 雪場卡片 | 照片、中英文名稱、國家與縣、「3D」標記、今天的營業狀態與積雪、「加入比較」 | 有名稱、縣、狀態與積雪、比較按鈕（`ResortCard`、`CompareButton`）；沒有照片與 3D 標記 |
| 載入更多 | 分頁載入 | 有（`PAGE_SIZE = 60`） |

列表頁要補的不多：卡片上的 3D 標記、「有 3D」篩選，以及精選專區。真正的工作在 3D 頁。

### 3D 頁（`/resorts/<slug>/3d`）

伺服器送出的只是空殼，內容都在瀏覽器裡畫。從空殼與列表頁可以看出：

- 先顯示一張靜態全景圖（`/resorts/3d/hakuba-iwatake-overview.webp`）和「載入 3D 地形」按鈕，使用者按下才載入較重的 3D 地圖。
- 三個分頁：路線、雪道、纜車。
- 路線規劃：選起點與終點，自動排出要搭的纜車與要滑的雪道。可選「避開進階雪道」或「只走初級雪道」。不需登入。
- 每個 3D 雪場有幾條人工挑選的「推薦路線」（每座 3 到 4 條）。
- 他們 146 座雪場中有 25 座有 3D 頁。

### 3D 頁是怎麼做的

以下是 2026 年 12 月 22 日從頁面公開的 HTML、JavaScript 檔案與它載入的資料檔看出來的。對方的檔名與版本隨時可能改變。

**框架。** Next.js（App Router，`/_next/static/…`，路由 `app/[locale]/resorts/[slug]/3d`）搭配 React、Tailwind CSS 的 class 名稱，並用 zod 檢查 API 回應。

**3D 引擎：three.js r160，不是地圖函式庫。** 頁面沒有用 MapLibre、Mapbox、Cesium 或 deck.gl。按下「載入 3D 地形」後，先檢查瀏覽器支援 WebGL2，再按需載入兩個程式區塊：

| 區塊 | 大小（原始／gzip） | 內容 |
|---|---|---|
| three.js | 508 kB／126 kB | 函式庫本身；畫布標記為 `data-engine="three.js r160"` |
| 他們的檢視器 | 132 kB／53 kB | 自己寫的程式，匯出 `createViewer`、`buildGraph`、`planRoute`、`runs`、`forest`、`cable`、`flightPath`、`smoothLine`、`centerline`、`grade`、`sampler` 等 |

也就是說，3D 場景和路線規劃（`buildGraph` → `planRoute`）都是在 three.js 上自己寫的，背後沒有現成的「3D 滑雪地圖」函式庫。

**資料：每座雪場一包預先做好的「3D 資料包」**，放在獨立網域，依日期分版本（例如 `https://3d.snowcompass.app/hakuba-iwatake/2026-12-21.2/`）。`manifest.json`（格式 `resort-3d-v1`）列出：

- `terrain.heightmap`：`near.bin`，513 × 513 的高度格網（`uint16-dm`，單位公寸），涵蓋雪場周圍半徑約 4 公里。另有範圍較大的 `far.bin` 與 `far.webp` 背景（半徑 32 公里），畫出遠方山脈。
- 地面影像：桌機用 `near.webp`、手機用 `overview.webp`，加上 `snow.webp` 雪地紋理，以及更細的圖磚層級（`mid`、`hd`、`trace`）。
- 圖層：`buildings.json`、`landmarks.json`、`vegetation.json`、`pois.json`。樹木依植被資料，以大量重複的積雪樹木圖像畫出。
- `cameraPresets`（命名視角，例如從山頂看白馬三山）與 `home` 預設視角。
- `sizes`：每座雪場手機版約 7.4 MB、桌機版約 7.8 MB。
- 資料來源：國土地理院（高度與航空照片）、OpenStreetMap（ODbL）、環境省生物多樣性中心（植被，政府標準利用規約 2.0）、Wikidata（CC0）。

**雪道與纜車**來自他們的 API `/api/resorts/<slug>/piste-map?locale=…`：OpenStreetMap 雪道（`name`、`names`、`difficulty`、`pisteType`）、纜車（`liftType`、`occupancy`、`durationSeconds`、`bubble`）與雪場範圍的 GeoJSON，附 OSM 標示。這和我們的 `public/data/pistes/<id>.json` 是同一類資料。

**手機。** 檢視器在手機、記憶體 4 GB 以下或 4 核以下的裝置上降低畫質，像素比上限 1.6，並用霧遮住遠處邊緣。

**推薦路線**各有一張靜態圖（`/resorts/3d/routes/hakuba-iwatake/<route>.webp`），應是從 3D 場景截出來的。

### 我們能用同樣的工具嗎？

| 方案 | 需要做什麼 | 適不適合我們 |
|---|---|---|
| **A. MapLibre 3D 地形（現有）** | 沿用 `ResortMap` 的 3D 開關，雪道與纜車貼在地形上，用 `runs-highlight` 畫路線 | **先做這個。** 不需新套件，284 座雪場一次就有，地形圖磚按需串流，底圖、資料來源標示與測試都已完成。看起來是傾斜的地圖，不像遊戲場景：沒有樹、沒有天空，雪道線條看起來是平的 |
| **B. three.js 加自己寫的檢視器（他們的做法）** | 加入 `three`（gzip 後約 126 kB，只在 3D 頁載入），寫一個檢視器，再加一個建置步驟替每座雪場做資料包：從國土地理院圖磚取高度與地面影像，從我們的 pistes 檔取雪道與纜車，可選樹木與建築 | **做得到，但工程很大。** 這就是他們網站的樣子，也適合靜態網站（資料包是放在 GitHub Pages 的靜態檔案）。但所有東西都要自己寫：鏡頭操作、標籤、點選、手機畫質分級和資料包產生器。每座雪場約 7 MB，所以只適合少數精選雪場；GitHub Pages 整個網站也有 1 GB 上限 |
| **C. MapLibre 加 three.js 自訂圖層** | 透過 MapLibre 的 custom layer API，在地圖裡加入 three.js 物件（纜車支柱、3D 標籤、樹木） | **若 A 看起來太平，之後再做。** 圖磚、地形與來源標示仍由 MapLibre 負責，只加需要的部分；兩邊的鏡頭要小心對齊 |
| D. Cesium、deck.gl、Mapbox GL | 換一套引擎 | **不用。** Cesium 有好幾 MB，為地球儀設計；deck.gl 多了我們用不到的 React 式圖層；Mapbox GL 需要付費 token。這些能做的 MapLibre 都已經能做 |

引擎不是難的地方。大家想要的路線規劃，是單純的路網程式（3.2 節），在 A、B、C 上都一樣。Snow Compass 的 `buildGraph` 與 `planRoute`，和我們提議的 `src/data/route.ts` 是同一個概念。

建議：先在現有的 MapLibre 3D 地圖（A）上做路網與規劃器。等規劃器可用、也知道哪些雪場值得多花功夫後，再決定要不要做 three.js 場景（B 或 C）。我們不使用他們的程式碼或資料；他們用的來源（國土地理院、OSM、環境省植被圖、Wikidata）我們也能在相同的標示條件下使用。

## 二、我們已經有的

大部分零件都在了。

| 零件 | 位置 | 說明 |
|---|---|---|
| 284 座雪場的雪道與纜車 | `public/data/pistes/<id>.json`，由 `npm run pistes`（`scripts/fetch-pistes.ts`）產生 | 透過 Overpass 取自 OpenStreetMap。雪道有名稱、難度與線段；纜車有名稱、種類與線段。座標取到小數 5 位（約 1 公尺） |
| 3D 地形 | `ResortMap` 的 3D 開關，`map.setTerrain({ source: 'dem', exaggeration: 1.4 })`，傾角 62 度 | Mapzen 地形圖磚（`mapStyle.ts` 的 `dem` 來源）；「地形」底圖有山影 |
| 雪道與纜車的畫法 | `mapStyle.ts` 的 `runs`、`runs-casing`、`runs-highlight`、`lifts` 與標籤圖層 | 依難度上色；`runs-highlight` 已能把選到的雪道畫成黃色光暈 |
| 完整雪道地圖頁 | `#/resort/<id>/map`（`src/pages/TrailMap.tsx`、`src/data/trailMap.ts`） | 雪道清單、纜車清單、各級總長、依程度篩選、飛到某條雪道 |
| 官方雪道名稱 | `public/data/details` 與 `trailMap.ts` 的比對 | 路線可以顯示官方的中文或英文名稱 |
| 高度查詢 | `npm run cross-check` 用國土地理院標高 API 查纜車站高度 | 同一個 API 可以算路線的高度剖面 |

缺的是**路網**：哪條雪道的終點接到哪座纜車的起點，以及每段要往哪個方向走。有了路網，排路線就是最短路徑搜尋。

## 三、怎麼做

### 3.1 資料：從線段到滑雪路網

做成建置步驟，像 `pistes` 一樣：新增腳本，例如 `npm run ski-graph`（`scripts/build-ski-graph.ts`），讀 `public/data/pistes/<id>.json`，寫出 `public/data/graph/<id>.json`。瀏覽器只載入做好的路網。

1. **節點。** 取每條雪道與纜車的兩端。距離小於約 25 公尺的端點合成一個節點（OSM 裡纜車和雪道常差幾公尺沒接上）。雪道也會在中途交會，所以雪道端點離另一條雪道上的某一點約 15 公尺內時，也接上去，並在那裡把那條雪道切開。
2. **方向。** OSM 的慣例是滑雪道沿滑行方向畫、纜車由下往上畫，但標註者不一定照做，所以要用高度檢查：建置時解碼 Mapzen terrarium PNG 圖磚，或用國土地理院標高 API 查兩端高度；「下坡」那端反而比較高時，就把線反過來。`aerialway:access=both` 的纜車，或也能搭下山的纜車，可以標成雙向。
3. **邊。** 每段雪道、每座纜車各一條邊，記錄：
   - `kind`：`run` 或 `lift`
   - `level`：我們的 `RunLevel`（纜車沒有）
   - `lengthM`（已有 `lineLengthM`）、`dropM`（下降或上升的高度）
   - `minutes`：大約時間。纜車：OSM 有標 `aerialway:duration` 就用，否則用長度 ÷ 各類纜車速度（纜車車廂約 5 m/s、吊椅約 2.3 m/s、拖牽約 3 m/s）。雪道：長度 ÷ 各程度的速度（初學者較慢）
   - 對應到 `PisteData` 的索引，讓地圖能標亮
4. **檢查。** 腳本對每座雪場列出：有多少節點到不了任何纜車、有多少纜車山頂站沒有雪道離開。這些是地圖資料缺漏（或合併距離設錯）。可在 `scripts/*.data.test.ts` 加資料測試：3D 雪場的路網斷成數塊時就失敗。

替代方案：[OpenSkiMap](https://openskimap.org/) 提供全球已整理好、附高度的雪道與纜車 GeoJSON（ODbL，由 OpenSkiMap 的開源處理程式從 OSM 產生）。它可以取代第 1、2 步，但那是一個很大的全球檔案，也多了一個要和我們資料保持一致的來源。先用我們自己的 OSM 資料；如果合併端點很難處理，再考慮 OpenSkiMap。

### 3.2 在瀏覽器裡排路線

一座雪場的路網最多幾百條邊，在小模組（`src/data/route.ts`）裡寫一般的 Dijkstra 就夠了，不需要套件。

- **成本** = `minutes`，每多搭一次纜車再加一點（大家偏好少換乘）。
- **「避開進階雪道」**：拿掉 `advanced`、`expert`、`freeride` 的邊。**「只走初級」**：只留 `novice` 與 `easy`。`unknown` 難度的雪道：可以走，但在路線上提醒。
- 選項下**排不出路線**時：明說，並提供關掉該選項後的路線。
- **起點與終點**：在地圖上點一下，或從纜車／雪道清單選。點擊位置吸附到最近的節點。預設起點可以是主纜車車廂或最下方的纜車站。
- **結果**：步驟清單（「搭 岩岳ゴンドラ ↑ 8 分」「滑 ビューコース，初級，1.2 km ↓」）、總時間、路線上最難的程度。名稱能對到官方雪道時用官方名稱，和雪道地圖頁一樣。
- 和 `src/data/` 其他模組一樣寫成純函式並加測試（`route.test.ts`，用手做的小路網）。

### 3.3 推薦路線

人工挑選，每座幾條：「初學者暖身」「山頂一路滑到底」「看風景」。存在雪場的 details 檔，記錄起訖節點，或依序列出纜車與雪道名稱，標題有中英文。`npm run validate-data` 檢查每個名稱都存在、路線接得起來。列表卡片上的「N 條推薦路線」就是這個數量。

### 3.4 頁面

- 路徑：`#/resort/<id>/3d`，和雪道地圖頁的 `#/resort/<id>/map` 並列（加到 `src/router.ts` 的 `parseRoute`）。也可以做成雪道地圖頁的一種模式而不是新頁面，實作時再決定。
- 第一眼：和他們一樣，先放靜態圖與「載入 3D 地形」按鈕。我們的 MapLibre 本來就只在要顯示地圖時才載入，但 3D 地形圖磚在手機上很重。靜態圖可以在建置時用 Playwright 截圖（`og-image` 已經這樣做），就仍是靜態檔案。
- 三個分頁，和他們相同：路線（規劃器＋推薦路線）、雪道（沿用雪道地圖頁的清單）、纜車。
- 地圖：沿用 `ResortMap`，打開 3D，`pitch` 約 60；每座雪場存一個起始 `bearing`，讓山面朝向鏡頭（記在 details 檔；日本雪場多半朝北或朝東）。路線用現有的 `runs-highlight` 圖層畫，換乘處加上編號標記。
- 可選：用 `chartKit` 畫路線的高度剖面。
- 加一段簡短說明：雪道資料來自 OpenStreetMap，可能不完整；路線只是參考，不代表安全判斷，也不知道哪些雪道或纜車今天關閉。

### 3.5 列表頁

- 每座雪場一個 `has3d` 旗標，路網通過 3.1 的檢查才設定。
- `ResortCard` 加「3D」標記，`FilterBar` 加「有 3D」篩選（和其他篩選一樣寫進網址）。
- 列表上方的精選專區：推薦路線最多的 3D 雪場。照片：我們沒有雪場照片，也不能用他們的；改用 3.4 產生的 3D 靜態圖，那是我們自己的圖。

## 四、成本與風險

- **地圖資料品質。** 整個功能建立在 OSM 上，雪道標得少的雪場做不出好的路網。只為通過連通檢查的雪場開放 3D；改善 OSM 本身（它是開放的）對大家都有幫助。
- **手機效能。** 3D 地形加傾角是全站最重的東西，所以要有載入按鈕，並在 3D 時關掉山影。
- **地形圖磚。** AWS 上的 Mapzen 圖磚免費，但不保證服務品質。國土地理院的 DEM 圖磚（`dem_png`）可當日本的備援。
- **資料來源標示。** 3D 模式下也要看得到「© OpenStreetMap contributors」與地形來源（`Attribution` 元件已處理）。
- **纜車營運狀態。** 在有纜車即時狀態之前（改進清單第 3 項），路線不考慮今天哪些纜車有開。

## 五、建議順序

每一步都是一個本身就有用的 PR：

1. `npm run ski-graph` 與連通檢查，列出哪些雪場通過。只動資料。
2. `src/data/route.ts` 與測試。
3. 3D 頁與規劃器，先做幾座資料完整的雪場。
4. 推薦路線與其檢查。
5. 列表頁：標記、篩選、精選專區。
6. 建置時產生 3D 靜態圖。

每個 PR 之前：`npm run validate-data`、`npm run typecheck`、`npm run lint`、`npm test`、`npm run e2e`。e2e 測試會攔截地圖圖磚，地形圖磚也要一併攔截。
