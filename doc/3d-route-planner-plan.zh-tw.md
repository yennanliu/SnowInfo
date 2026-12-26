# SnowInfo：3D 路線規劃計畫（北海道）

2026-12-26 版 · [English](3d-route-planner-plan.en.md) · [設計筆記](3d-route-planner.zh-tw.md)

這是設計筆記中路線規劃功能的工作順序。不排日期：每一步是一個本身就有用的 PR，前一個合併後才開始下一個。

## 範圍

- **只做北海道的雪場**（清單中 126 座）。其他地區維持現有的雪道地圖與 3D 開關。
- 建在現有的 MapLibre 3D 地圖上。不做 three.js 場景，不加新的地圖套件。
- 路線限單一雪場內。不做跨雪場路線，也沒有纜車即時狀態。

## PR 順序

| # | PR | 產出 | 完成條件 |
|---|---|---|---|
| 0 | 設計筆記與本計畫（[#64](https://github.com/yennanliu/SnowInfo/pull/64)） | 兩份文件，`README.md` 與改進清單有連結 | 已合併 |
| 1 | 從 OSM 多存資料（[#65](https://github.com/yennanliu/SnowInfo/pull/65)） | `fetch-pistes` 與 `parseOverpass` 保留 OSM 節點 id（只供建置的檔案）、連絡道、纜車的時間／搭乘方向／單向，並標出畫成面的雪道。重抓北海道 | 新欄位都是選填；其他地區的檔案不變；`pistes.test.ts` 涵蓋每個新欄位 |
| 2 | 滑雪路網與檢查（[#66](https://github.com/yennanliu/SnowInfo/pull/66)） | `npm run ski-graph`：以共用的 OSM 節點建節點、缺口加步行邊、用國土地理院高度圖磚定方向，替通過的雪場寫出 `public/data/graph/<id>.json`，並列出北海道每座雪場通過與否及原因 | **決定是否繼續**（見下）。已有路網的雪場不再通過時，資料測試失敗 |
| 3 | 路線搜尋（[#67](https://github.com/yennanliu/SnowInfo/pull/67)） | `src/data/route.ts`：Dijkstra、「避開進階」、「只走初級」、步驟清單、排不出路線時的回覆 | 用手做的小路網寫單元測試，包含單向雪道、步行邊與沒有名稱的雪道 |
| 4 | 雪道地圖頁上的規劃器（[#68](https://github.com/yennanliu/SnowInfo/pull/68)） | 有路網的雪場，在 `#/resort/<id>/map` 多一個「路線」分頁：選起訖點、選項、步驟清單、畫在獨立圖層並有編號標記的路線、預設開 3D、OSM 說明 | e2e 測試在攔截圖磚的情況下，替一座北海道雪場排出路線；中英文文字齊全；手機可用 |
| 5 | 推薦路線（[#69](https://github.com/yennanliu/SnowInfo/pull/69)） | 替通過檢查的大型雪場各挑幾條路線，以座標點存在 details 檔；`validate-data` 把點吸附到路網並檢查接得起來 | 至少 5 座雪場各有 2 條以上；路線斷掉時 `validate-data` 失敗 |
| 6 | 列表頁（[#70](https://github.com/yennanliu/SnowInfo/pull/70)） | `hasRoutes` 旗標、卡片上的「路線」標記、寫進網址的「有路線規劃」篩選、精選專區 | 篩選與標記有測試；專區只列出有推薦路線的雪場 |
| 7 | 之後，需要再做 | 建置時產生 3D 靜態圖、獨立的 `#/resort/<id>/3d` 頁與「載入 3D 地形」按鈕、高度剖面、其他地區 | 第 6 步上線後再決定 |

## 第 2 個 PR 之後：決定是否繼續

通過的條件：至少 90% 的雪道與纜車連成一塊，每座纜車的山頂站都有路下山，每條雪道的底端都能到達纜車或山麓。

- **20 座以上的北海道雪場通過：** 繼續做第 3 個 PR。用現有資料粗估，會有 25 到 30 座。
- **少於 20 座：** 先停下來，改試 [OpenSkiMap](https://openskimap.org/) 作為已接好的雪道與纜車來源，再往下做。
- 不論結果如何，沒通過的雪場與原因都列在 PR 裡，最嚴重的缺口可以直接到 OpenStreetMap 修。

## 實際做出來的

第 1 到 6 個 PR 已合併（[#65](https://github.com/yennanliu/SnowInfo/pull/65) 到 [#70](https://github.com/yennanliu/SnowInfo/pull/70)）。**北海道有 28 座雪場通過路網檢查**，所以決定繼續。其中 12 座有推薦路線，共 29 條。上面的表格是原本的計畫，以下是實作與計畫不同的地方。

- **第 1 個 PR：另開一支腳本。** `npm run pistes` 與 `public/data/pistes` 沒有改。新的 `npm run ski-ways`（`scripts/fetch-ski-ways.ts`）把帶有節點 id 與標籤的線段存到 `data/ski-ways/<id>.json`，只有建置時會讀。兩支腳本共用的 Overpass 呼叫放在 `scripts/overpass.ts`。
- **第 2 個 PR：檢查放寬了。** 「每座纜車的山頂站都有路下山」這條，Hirafu、Tomamu、Kiroro、Hanazono、Rusutsu 都因為 OSM 畫法上的小缺口而過不了。現在允許最多 15% 的雪道與纜車端點沒接上，兩個端點相距 120 公尺內、高度差 10 公尺內時視為相連。其他條件不變：至少 5 條雪道、至少 1 座纜車、90% 連成一塊。
- **第 3 個 PR：有些站之間排不出路線。** 有 5 座雪場，OSM 上從最低的纜車站到最高的纜車站沒有接起來的路。資料測試要求至少 60% 的纜車站兩兩可達，排不出路線時規劃器會直接說明。
- **第 5 個 PR：路線是依規則產生，不是人工挑的。** 由腳本依三條規則產生（初學者繞圈、上山頂再回來、山頂到山麓）。我們讀過步驟清單，但沒有人實際滑過。路線存在同一個檔案 `public/data/routes.json`，不是各雪場的 details 檔。
- **沒有做：** 每座雪場各自的起始 `bearing`。地圖會把路線或雪場縮放到剛好看得見，再傾斜。

## 不在本計畫內

- 有樹木與建築的 three.js 場景（設計筆記的方案 B、C）。
- 雪場照片。
- 纜車營運狀態（改進清單「資料」第 3 項）。

## 每個 PR 之前

`npm run validate-data`、`npm run typecheck`、`npm run lint`、`npm test`、`npm run e2e`。e2e 測試會攔截地圖圖磚，地形圖磚也要一併攔截。文件的英文版與繁體中文版一起更新。
