# SnowInfo — 實作計畫

更新日期：2026-12-07 · [English version](plan.en.md) · [設計文件](design-doc.zh-tw.md)

SnowInfo 預計 6 週上線（目標：2027-01-18 當週），收錄 NAVITIME 滑雪頁面上的所有雪場，加上北海道所有滑雪場，約 200–250 個。程式開發只是較小的部分，約一半工作量在蒐集雪場資料，因此資料工作從第 1 週起與開發並行。

## 階段

| 階段 | 週次 | 交付物 | 完成條件 |
| --- | --- | --- | --- |
| P0 雪場清單 | 1 | `data/resort-list.csv`：每個收錄雪場一列，含 id、日文名稱、縣市與來源清單 | NAVITIME 與北海道清單合併、去除重複、記錄總數 |
| P1 應用骨架 | 1 | Vite + Preact + TS 專案、型別、`validate-data` 腳本、含 10 個範例雪場的列表頁、GitHub Pages 部署 | `main` 自動部署；資料不合格時 CI 失敗 |
| P2 即時雪況 | 2 | Open-Meteo 用戶端（每批 100、快取 1 小時）、`computeStatus()`、狀態標籤、篩選、頁尾來源標註 | 單元測試涵蓋每條狀態規則；天氣無法取得時頁面仍可用 |
| P3 資料批次 A：北海道 | 2–3 | 北海道約 126 個雪場的必填欄位 | 北海道所有資料通過 `validate-data` |
| P4 詳細頁與地圖 | 3 | 詳細頁、聚合標記的 Leaflet 地圖、OpenSnowMap 圖層、雪道圖連結 | 不論有無選填欄位，每個雪場頁面都能正常顯示 |
| P5 資料批次 B：日本其他地區 | 4–5 | 北海道以外 NAVITIME 雪場的必填欄位 | 所有資料通過 `validate-data`；雪場數與 `resort-list.csv` 一致 |
| P6 打磨與上線 | 5–6 | 繁中與英文文案審閱、約 30 個最大雪場的人工覆寫、無障礙與 Lighthouse 檢查 | 完成下方上線檢查清單 |

## P0：建立雪場清單

1. **NAVITIME 清單（人工）。** NAVITIME 拒絕自動抓取，需人工從 <https://japantravel.navitime.com/zh-tw/area/jp/feature/skiSnowboard> 抄錄每個雪場的名稱、縣市與 NAVITIME 連結到 CSV，並記錄總數。
2. **北海道清單（2026-12-07 完成，126 筆）。** 取 SnowJapan 北海道頁面上所有營運中的雪場（2026–27 雪季共 126 個）：<https://www.snowjapan.com/ski-areas-in-japan/hokkaido>
3. **標記停業雪場（北海道已完成）。** 本季未營業的雪場保留該列，`season_2026_27` 設為 `not_operating`；北海道有 2 個。
4. **合併。** 以日文名稱比對 NAVITIME 的北海道雪場與 SnowJapan 資料，合併為一列，`listedOn` 同時記錄兩個來源。
5. **指定 id。** 每個雪場一個小寫羅馬拼音 slug，例如 `niseko-grand-hirafu`，全檔不重複。

清單位於 [`data/resort-list.csv`](../data/resort-list.csv)；欄位說明與維護規則見 [`data/README.md`](../data/README.md)，以 `python3 scripts/check_resort_list.py` 驗證。

## 資料欄位：必填與選填

必填欄位讓第一輪每個雪場約 10 分鐘，250 個約 40 小時（估計值）。選填欄位先補大型雪場，之後逐步補齊。

| 欄位 | 必填 | 資料來源 |
| --- | --- | --- |
| `name.ja`、`name.en` | 是 | 官網、SnowJapan |
| `name.zhTW` | 是 | NAVITIME 繁中頁面；沒有時由日文翻譯 |
| `prefecture`、`region`、`subRegion` | 是（北海道需 `subRegion`） | 官網地址 |
| `location`（山腳區域經緯度） | 是 | OpenStreetMap 或官網交通頁 |
| `season.plannedOpen`、`season.plannedClose` | 是 | 官方 2026–27 雪季公告 |
| `website`、`sourceUrl`、`updatedAt` | 是 | 官網 |
| `intro.en`、`intro.zhTW`（1–2 句） | 是 | 依官網內容自行撰寫 |
| `elevation`、`stats` | 否 | 官網、雪道介紹 |
| `trailMap` | 否（約 30 個最大雪場為必填） | 官方雪道圖頁面 |

## 開發工作

### P1 應用骨架
- [ ] 建立 Vite + Preact + TypeScript、ESLint、Prettier
- [ ] 依設計文件撰寫 `src/types.ts`
- [ ] 撰寫 `scripts/validate-data.ts`：schema、id 不重複、座標在日本境內、開場日早於關閉日
- [ ] 在 `resorts.json` 加入 10 個範例雪場
- [ ] 完成卡片式列表頁
- [ ] 加入 GitHub Actions：驗證、建置、部署到 GitHub Pages

### P2 即時雪況
- [ ] `weather.ts`：座標每 100 個一批，抓取 `snow_depth` 與 `snowfall_sum`，於 `localStorage` 快取 1 小時
- [ ] `status.ts`：`computeStatus()`，7 條規則與門檻設定
- [ ] 每條規則與門檻邊界的 Vitest 測試
- [ ] 狀態標籤、地區／縣市／狀態篩選、搜尋、URL 參數同步
- [ ] 頁尾來源標註：Open-Meteo（CC BY 4.0）、OpenStreetMap、OpenSnowMap
- [ ] Open-Meteo 無法連線時的退回顯示

### P4 詳細頁與地圖
- [ ] 詳細頁區塊：標題、雪季、目前雪況、雪道地圖、簡介、連結
- [ ] 列表頁 Leaflet 地圖與標記聚合
- [ ] 詳細頁 OpenSnowMap 雪道圖層
- [ ] 隱藏空白的選填區塊
- [ ] 超過 100 張卡片時虛擬捲動

### P6 打磨與上線
- [ ] 繁中與英文字典由母語者審閱
- [ ] 約 30 個最大雪場填入 `status-overrides.json`
- [ ] Lighthouse 行動版效能與無障礙皆 ≥ 90
- [ ] Playwright 煙霧測試：列表載入、篩選可用、詳細頁可開啟

## 上線檢查清單

- [ ] `resort-list.csv` 中每個雪場都在 `resorts.json` 且通過驗證
- [ ] 每頁都看得到 Open-Meteo 來源標註
- [ ] 沒有廣告或付費功能（免費方案條款）
- [ ] 每次造訪以 3 次以內的請求載入所有雪場天氣
- [ ] 所有顯示狀態處皆標示「官方」或「估計」
- [ ] 網站已在 GitHub Pages 上線

## 上線後

- 雪季期間每週：更新大型雪場的 `status-overrides.json`。
- 每年雪季前（10 月）：更新開場日期，移除停業雪場。
- 選配：排程 GitHub Action 每小時產生 `conditions.json`，訪客不必再呼叫天氣 API。
- 選配：日文介面。

## 待決問題

- [ ] 由誰人工抄錄 NAVITIME 清單（P0 第 1 步）？
- [ ] 資料批次 A、B 由誰負責？
- [ ] 雪季期間由誰維護 `status-overrides.json`？
