# 用 AI 助理規劃滑雪行程（SnowInfo 技能）

[English](llm-skills.en.md)

**snowinfo-trip-planner** 技能讓 AI 助理根據 SnowInfo 的資料回答滑雪行程問題，支援 Claude、Codex 與 Gemini。助理可以：

- 依程度、特色、雪況、價格與距離找雪場；
- 從住宿地點算出巴士路線與一日花費；
- 即時搜尋住宿；
- 排出每日行程；
- 說明每項資訊有多新、多可靠。

網站上的 **[AI 規劃](https://yennj12.js.org/SnowInfo/#/ai)** 頁面介紹技能的功能，包括在瀏覽器中執行技能小工具的即時示範、對話流程範例、各助理的安裝方式與下載連結。

技能採用開放的 [Agent Skills](https://agentskills.io) 格式，就是一個資料夾：

```
.agents/skills/snowinfo-trip-planner/
  SKILL.md               助理的工作步驟
  references/data.md     SnowInfo 的檔案、欄位與各項準確度
  references/planning.md 選雪場、交通、住宿、費用與行程格式
  scripts/snowinfo.mjs   查詢即時資料的小工具（Node 18 以上，免安裝）
  scripts/costs.mjs      加總行程費用（單價 × 數量，日圓換算成你的幣別）
  scripts/plan-maps.mjs  畫行程地圖：飯店、走到巴士站的路線、交通路線（OpenStreetMap）
  templates/trip-plan.html  行程網頁範本：訂購清單、每日行程、費用、淺色／深色、PDF
```

## 使用方式

| 助理 | 做法 |
| --- | --- |
| **Claude Code** | 在本專案中開啟即可：`.claude/skills/snowinfo-trip-planner` 已連到技能。在其他地方使用時，把資料夾複製到 `~/.claude/skills/`。 |
| **Claude App（claude.ai、桌面版）** | 下載 [snowinfo-trip-planner.zip](https://yennj12.js.org/SnowInfo/snowinfo-trip-planner.zip)（或執行 `npm run skill:zip`），再到「設定 → 功能 → 技能」上傳。App 無法執行小工具，Claude 會改為直接讀取網站上的 JSON 檔。 |
| **Codex CLI** | 在本專案中開啟即可，Codex 會讀取 `.agents/skills/`。在其他地方使用時，把資料夾複製到 `~/.agents/skills/`。輸入 `$snowinfo-trip-planner` 或 `/skills` 呼叫。 |
| **Gemini CLI** | 在本專案中開啟即可，Gemini 會讀取 `.agents/skills/`。在其他地方使用時，把資料夾複製到 `~/.gemini/skills/`，或執行 `gemini skills link .agents/skills/snowinfo-trip-planner`。用 `/skills list` 確認。 |
| **其他聊天 App**（ChatGPT、Gemini App） | 把 `SKILL.md` 與兩個 `references` 檔案貼進自訂指示（例如 GPT 或 Gem），並開啟網頁瀏覽，讓助理能讀取資料。 |

接著直接提問，例如：

- 「兩個初學者加一個滑得不錯的人，2027 年 2 月 10 到 14 日住札幌、沒有開車，去哪些雪場？大概要花多少？」
- 「札幌出發、一日來回、預算一萬日圓以內、適合刻滑的雪場？」
- 「手稻現在有開嗎？這個資訊有多可靠？」
- 「一月下旬帶小孩在二世谷玩 5 天，幫我排行程並找離纜車近的住宿。」

## 小工具

可以自己執行，看看助理拿到哪些資料（不加參數執行可查看全部選項）：

```bash
cd .agents/skills/snowinfo-trip-planner
node scripts/snowinfo.mjs find --from sapporo --level firstTimer --feature night --sort cost
node scripts/snowinfo.mjs resort sapporo-teine --from sapporo --date 2027-02-10
node scripts/snowinfo.mjs audit sapporo-teine
node scripts/snowinfo.mjs audit --all
```

| 指令 | 內容 |
| --- | --- |
| `find` | 依程度、特色、距離、價格與雪季篩選雪場，可依雪深、新雪、距離、票價、花費或規模排序。每列包含今天的狀態、目前雪況、直線距離、從出發地最便宜的巴士、一日券，以及一日花費（一日券加來回巴士）。 |
| `resort` | 單一雪場的完整資料。加上 `--date` 會顯示該日是否在雪季內，以及那一週的常年降雪（過去 10 季平均）。 |
| `audit` | 每項資訊的可信度（高、中、低或缺少），附上原因與可查證的網頁。 |
| `bases` | 可作為出發地的地點：札幌、新千歲、二世谷、富良野、旭川、東京、越後湯澤、長野、白馬、仙台、大阪…，也可以輸入任意「緯度,經度」。 |
| `transfers` | 來自業者官網的機場與新幹線票價：新千歲往返札幌、東京往返越後湯澤／長野／輕井澤／盛岡／山形、長野往返白馬、成田與羽田往返東京。 |

預設讀取網站上的即時資料（`https://yennj12.js.org/SnowInfo/data/`）。在本專案中加上 `--data public/data` 可改用本機檔案，請先執行 `npm run data`。

### 可以直接照著訂的行程與費用

如果你要的是「照著做就能訂好」的行程，助理會寫成一份訂購清單：每一項都列出訂購網頁（每間飯店、每條要預約的巴士都有）、要選什麼（日期、巴士班次與上車點、票種、租借方案）、價格、截止時間和取消費，而且都會到業者官網核對。規則寫在 `references/planning.md` 的「Booking-ready plans」一節，也包含怎麼輸出 PDF。做成網頁的行程會用 `templates/trip-plan.html` 當範本：最上面是結論和預算，接著是可以打勾的訂購清單、每日行程、費用，可以依價格、房間大小、到巴士站的步行時間排序的住宿比較（表格上方有一排排序按鈕和「全部展開」；每間飯店旁有「詳情」標籤，點了會展開它的步行地圖，以及官網、樂天、じゃらん、Booking.com、Agoda 各自的價格），路線圖，以及先用一張表列出每段交通的交通細節，有淺色／深色切換按鈕，手機和 A4 列印都有對應的版面。交出行程前，助理會再檢查：預算有沒有含機票、用每個價格的高價來比；星期幾和截止日；每間飯店每一晚都有空房；新版本沒有漏掉舊版的項目（「Before you hand a plan over」一節）。

`scripts/costs.mjs` 會從一個小 JSON 檔加總費用：每項是單價 × 數量，日圓用你給的匯率換算。價格可以是一個範圍（`[最低, 最高]`，例如每晚不同的房價），`split` 可以把雙人房這類費用平分，預算那一行會分別寫出低價和高價時剩多少：

```bash
node scripts/costs.mjs plan.json --lang zh-TW
node scripts/costs.mjs plan.json --rate 0.205
```

### 放到網站上的行程

網站的[旅遊行程](https://yennj12.js.org/SnowInfo/#/plans)頁面列出已發布的行程：日期、每人花費、版本、建立和更新日期，以及狀態（草稿、可以開始訂、已訂好、已出發）。每份行程都是獨立的 HTML 網頁。要發布一份行程，把它複製到 `public/plans/<id>/index.html`（地圖圖片放在旁邊），在 `public/data/plans.json` 加一筆，再跑 `npm run validate-data`。步驟寫在 `references/planning.md` 的「Publishing a plan on the site」一節。網站只放 HTML，不放 PDF。

## 技能不知道的事

SnowInfo 沒有住宿、機票、火車或租借裝備的資料，助理會即時搜尋，並且必須註明來源與日期。部分 SnowInfo 資料是推估值，技能也會這樣標示：

- **營業狀態：**除非已依官方消息確認，否則是推估。
- **積雪深度：**天氣模型的估計，不是實測。
- **巴士與票價：**只代表讀取當季的資訊。

技能要求助理在每份行程最後附上「資料可靠度」表。這些內容在 `references/data.md` 中有詳細說明。

## 維護

- 網站的 AI 頁面直接匯入同一個小工具（`src/components/SkillDemo.tsx`），因此示範結果與助理執行的一致。建置時會產生下載檔 `dist/snowinfo-trip-planner.zip`（`scripts/build-skill-zip.ts`）。
- 小工具與網站採用相同的營業狀態規則。`scripts/snowinfo.test.mjs` 會比對兩者，規則不一致時測試就會失敗。這個測試包含在 `npm test` 中。
- 資料新增欄位時，請更新 `references/data.md`；如果行程規劃用得到，也請更新小工具。

## 回答品質測試（evals）

`evals/` 用來檢查助理使用技能回答得好不好。`evals/questions.json` 有 14 個固定問題，英文與繁體中文各半，包括：札幌出發一日行程、預算、二世谷粉雪、親子行程、夜間滑雪、現在哪裡開了、兩個雪場比較、從機場出發、資料可靠度、便宜的小雪場、五天行程、從東京搭新幹線去湯澤的週末，以及白馬與野澤溫泉比較。

`node evals/run.mjs`（或 `npm run evals`）會在這個專案中用 Claude Code（`claude -p`）逐一提問，把回答存到 `evals/results/`，然後評分。加上 `--agent codex` 改用 Codex CLI，`--only <id>,<id>` 只問部分問題，`--grade <資料夾>` 重新評分已存的回答而不再提問。只要有一個回答沒通過，程式就會以錯誤結束。GitHub Actions 中的 **AI evals** 工作流程可以手動執行，需要設定 `ANTHROPIC_API_KEY` secret。

評分（`evals/grade.mjs`）使用固定規則，不用另一個模型判斷：

| 檢查 | 通過條件 |
|---|---|
| 語言 | 用提問的語言回答，日文名稱不算錯。 |
| 可靠度 | 有技能要求的「資料可靠度」表格。 |
| 連結 | 至少連結一個 SnowInfo 雪場頁面，且連到的雪場都存在。 |
| 雪場 | 提到至少一個問題相關的雪場（問題有指定地點時）。 |
| 價格 | 寫出的每個纜車票或巴士價格都在資料中，或能由資料算出：成人一日券或車資乘以 2 到 6，或一日券加一到兩趟車資。合計、預算、住宿與租借不檢查；回答自己標為不確定的價格（寫著「未確認」，或在可靠度表中標為「低」）也不檢查。 |

`evals/grade.test.mjs` 用範例回答測試評分規則，包含在 `npm test` 中。
