/**
 * The AI trip-planner page: what the skill does, a live demo of its helper on
 * this site's data, an example session, and how to set it up in each assistant.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CopyBlock } from '../components/CopyButton';
import { SkillDemo } from '../components/SkillDemo';
import { t, type Lang } from '../i18n';
import { SITE_TITLE } from '../site';

export const SKILL_REPO = 'https://github.com/yennanliu/SnowInfo/tree/main/.agents/skills/snowinfo-trip-planner';
export const SKILL_ZIP = './snowinfo-trip-planner.zip';
const RAW = 'https://raw.githubusercontent.com/yennanliu/SnowInfo/main/.agents/skills/snowinfo-trip-planner';
const CLONE = 'git clone https://github.com/yennanliu/SnowInfo.git\ncd SnowInfo';

type Block = { kind: 'p'; text: string } | { kind: 'code'; text: string } | { kind: 'link'; text: string; href: string; download?: boolean };
interface Setup { id: string; name: string; steps: Block[][] }
interface Copy {
  title: string;
  lead: string;
  can: { icon: string; title: string; text: string }[];
  demoTitle: string;
  demoLead: string;
  sessionTitle: string;
  sessionLead: string;
  session: { who: 'you' | 'ai' | 'tool'; text: string; code?: string }[];
  setupTitle: string;
  setupLead: string;
  setups: Setup[];
  askTitle: string;
  asks: string[];
  limitsTitle: string;
  limits: string[];
}

const p = (text: string): Block => ({ kind: 'p', text });
const code = (text: string): Block => ({ kind: 'code', text });
const link = (text: string, href: string, download = false): Block => ({ kind: 'link', text, href, download });

const COPY: Record<Lang, Copy> = {
  en: {
    title: 'Plan your ski trip with an AI assistant',
    lead: 'SnowInfo comes with a free skill for Claude, Codex and Gemini. It lets an assistant answer ski-trip questions from this site’s data: which resorts suit you, how to get there, what a day costs and where to stay. It also says how sure it is about each fact.',
    can: [
      { icon: '🎿', title: 'Find the right resorts', text: 'By level, features (night skiing, powder, family…), snow, price and distance from where you stay.' },
      { icon: '🚌', title: 'Transport and day cost', text: 'Ski buses and shuttles from cities, stations and airports across Japan (Sapporo, Tokyo, Echigo-Yuzawa, Nagano, Osaka…), with fares and booking notes, plus the cost of a day: pass and return bus.' },
      { icon: '🏨', title: 'Hotels', text: 'Searches live for stays on or near the slopes, or in a city base on the ski-bus route, with the source and date.' },
      { icon: '🗓', title: 'Day-by-day plan', text: 'Checks that your dates are in season, the typical snow that week, a backup for bad weather, and what to book now.' },
      { icon: '💡', title: 'Suggestions', text: 'Points out what you didn’t ask about: cheaper web tickets, night skiing on arrival day, a closer resort with similar runs.' },
      { icon: '🔎', title: 'Data audit', text: 'Rates each fact high, medium or low, for example estimated status, model snow or last season’s bus fares, and links where to check it.' },
    ],
    demoTitle: 'Live demo: what the AI sees',
    demoLead: 'The assistant runs a small helper on SnowInfo’s data before it answers. This demo runs the same helper in your browser. Choose a base, a date and what you want: you get the question to ask your AI, the command it runs and the results it reads. Tap Audit to see how reliable a resort’s data is.',
    sessionTitle: 'What a session looks like',
    sessionLead: 'The steps an assistant with the skill follows. The numbers in a real answer come from the live data, like the demo above.',
    session: [
      { who: 'you', text: 'Two beginners and one good skier, staying in Sapporo 10–14 Feb 2027, no car. Which resorts, and what will it cost?' },
      { who: 'ai', text: 'Reads the skill, notes the dates, the base (Sapporo), the levels and public transport, and shortlists resorts that suit both levels and are reachable by bus.' },
      { who: 'tool', text: 'Shortlist', code: 'node scripts/snowinfo.mjs find --from sapporo --date 2027-02-10 --level firstTimer,steeps --feature bus --sort cost' },
      { who: 'tool', text: 'Check each resort for the dates', code: 'node scripts/snowinfo.mjs resort sapporo-teine --from sapporo --date 2027-02-10' },
      { who: 'ai', text: 'Searches the web for hotels near the ski-bus stops in Sapporo, and notes the price range, source and date.' },
      { who: 'tool', text: 'Check how reliable the facts are', code: 'node scripts/snowinfo.mjs audit sapporo-teine' },
      { who: 'ai', text: 'Answers with 3 resorts and why, a day-by-day plan with bus times to book, a cost table per person, hotel options, a weather backup, and a “How sure is this” table with links.' },
    ],
    setupTitle: 'Set it up',
    setupLead: 'One skill folder works in every assistant below. Command-line assistants run the helper; chat apps read the data files from this site instead.',
    setups: [
      {
        id: 'claude-code', name: 'Claude Code',
        steps: [
          [p('Get the repository. The skill is already linked in .claude/skills.'), code(CLONE)],
          [p('Start Claude Code in that folder and ask your question. Claude uses the skill on its own, or you can type /snowinfo-trip-planner.'), code('claude')],
          [p('To use it in any folder, copy the skill to your user skills folder:'), code('cp -r .agents/skills/snowinfo-trip-planner ~/.claude/skills/')],
        ],
      },
      {
        id: 'claude-app', name: 'Claude app',
        steps: [
          [p('Download the skill as a zip:'), link('snowinfo-trip-planner.zip', SKILL_ZIP, true)],
          [p('In Claude (web or desktop), open Settings → Capabilities, turn on Skills, and upload the zip.')],
          [p('Start a chat and ask. The app cannot run the helper, so Claude reads the JSON files from this site and works out the same numbers.')],
        ],
      },
      {
        id: 'codex', name: 'Codex CLI',
        steps: [
          [p('Get the repository. Codex reads skills from .agents/skills.'), code(CLONE)],
          [p('Start Codex and ask, or type $snowinfo-trip-planner (/skills lists the skills).'), code('codex')],
          [p('To use it everywhere, copy it to your user skills folder:'), code('cp -r .agents/skills/snowinfo-trip-planner ~/.agents/skills/')],
        ],
      },
      {
        id: 'gemini', name: 'Gemini CLI',
        steps: [
          [p('Get the repository. Gemini CLI reads skills from .agents/skills.'), code(CLONE)],
          [p('Start Gemini and check that the skill is listed, then ask.'), code('gemini\n/skills list')],
          [p('To use it everywhere, link it to your user skills:'), code('gemini skills link .agents/skills/snowinfo-trip-planner')],
        ],
      },
      {
        id: 'chat', name: 'ChatGPT / Gemini app',
        steps: [
          [p('Create a custom GPT or a Gem, and paste these three files into its instructions (or attach them as knowledge):'), link('SKILL.md', `${RAW}/SKILL.md`), link('references/data.md', `${RAW}/references/data.md`), link('references/planning.md', `${RAW}/references/planning.md`)],
          [p('Turn on web browsing, so it can fetch https://yennj12.js.org/SnowInfo/data/ and search for hotels.')],
          [p('Ask your question. Without the helper, answers take longer, so ask for fewer resorts at a time.')],
        ],
      },
    ],
    askTitle: 'Questions to try',
    asks: [
      'Two beginners and one good skier, staying in Sapporo 10–14 Feb 2027, no car. Which resorts, and what will it cost?',
      'Cheapest day trip from Sapporo for carving practice, under ¥10,000 including the bus?',
      'Is Sapporo Teine open now, and how sure is that?',
      'Plan 5 days in Niseko in late January for a family with kids; find hotels near the lifts.',
      'Where is the best chance of powder near Asahikawa in the next 3 days?',
      'A weekend from Tokyo by shinkansen in February: Yuzawa or Hakuba, and what will it cost?',
      'Which resorts near Osaka or Kyoto can a beginner reach by bus for a day trip?',
    ],
    limitsTitle: 'Good to know',
    limits: [
      'Hotels, flights, trains and rental prices are not in SnowInfo. The assistant searches for them live and should give the source and the date.',
      'Open/closed status is estimated from season dates and modelled snow, unless it has been confirmed from official news. Check the resort’s site before you go.',
      'Snow depth is a weather-model estimate at the resort, not a measurement, and is often lower than on the slopes.',
      'Ticket and bus prices are only as current as the season they were read for. The audit flags older ones and tour-package fares.',
      'The helper reports in English, because that is what the assistant reads. The assistant answers in your language.',
    ],
  },
  'zh-TW': {
    title: '用 AI 助理規劃滑雪行程',
    lead: 'SnowInfo 提供免費的 AI 技能，可用於 Claude、Codex 與 Gemini。助理會根據本站資料回答滑雪行程問題：哪些雪場適合你、怎麼去、一天花多少、住哪裡，並說明每項資訊有多可靠。',
    can: [
      { icon: '🎿', title: '找到適合的雪場', text: '依程度、特色（夜間滑雪、粉雪、親子…）、雪況、價格，以及與住宿地點的距離篩選。' },
      { icon: '🚌', title: '交通與一日花費', text: '從日本各地城市、車站與機場（札幌、東京、越後湯澤、長野、大阪…）出發的滑雪巴士與接駁車，附票價與預約須知；並算出一日花費（纜車票加來回巴士）。' },
      { icon: '🏨', title: '住宿', text: '即時搜尋雪場內、雪場附近，或滑雪巴士沿線城市的住宿，並註明來源與日期。' },
      { icon: '🗓', title: '每日行程', text: '確認日期在雪季內、那一週的常年降雪，安排壞天氣的備案，並列出該先預訂的項目。' },
      { icon: '💡', title: '建議', text: '提醒你沒想到的事：網路購票較便宜、抵達當天可滑夜場、較近且雪道相似的雪場。' },
      { icon: '🔎', title: '資料稽核', text: '為每項資訊評定高、中、低可信度（例如推估的營業狀態、模型雪況、上一季的巴士票價），並附查證連結。' },
    ],
    demoTitle: '即時示範：AI 看到的資料',
    demoLead: '助理回答前，會先用小工具查詢 SnowInfo 的資料。這個示範在你的瀏覽器中執行同一個小工具。選擇出發地、日期與需求，就能看到可以問 AI 的問題、AI 執行的指令，以及它讀到的結果。點「稽核」可查看雪場資料的可靠度。',
    sessionTitle: '對話的流程',
    sessionLead: '裝好技能的助理會依照以下步驟回答。實際回答中的數字來自即時資料，就像上面的示範。',
    session: [
      { who: 'you', text: '兩個初學者加一個滑得不錯的人，2027 年 2 月 10 到 14 日住札幌、沒有開車，去哪些雪場？大概要花多少？' },
      { who: 'ai', text: '讀取技能，記下日期、出發地（札幌）、程度與大眾運輸，挑出同時適合兩種程度、又能搭巴士到達的雪場。' },
      { who: 'tool', text: '列出候選雪場', code: 'node scripts/snowinfo.mjs find --from sapporo --date 2027-02-10 --level firstTimer,steeps --feature bus --sort cost' },
      { who: 'tool', text: '逐一確認雪場在這些日期的狀況', code: 'node scripts/snowinfo.mjs resort sapporo-teine --from sapporo --date 2027-02-10' },
      { who: 'ai', text: '上網搜尋札幌滑雪巴士站附近的住宿，記下價格範圍、來源與日期。' },
      { who: 'tool', text: '確認資料可靠度', code: 'node scripts/snowinfo.mjs audit sapporo-teine' },
      { who: 'ai', text: '回覆 3 個雪場與推薦理由、每日行程與要預約的巴士班次、每人費用表、住宿選項、壞天氣備案，以及附連結的「資料可靠度」表。' },
    ],
    setupTitle: '安裝方式',
    setupLead: '同一個技能資料夾可用於以下所有助理。命令列助理會執行小工具；聊天 App 則改為讀取本站的資料檔。',
    setups: [
      {
        id: 'claude-code', name: 'Claude Code',
        steps: [
          [p('下載專案。技能已連到 .claude/skills。'), code(CLONE)],
          [p('在該資料夾啟動 Claude Code 並直接提問。Claude 會自動使用技能，也可以輸入 /snowinfo-trip-planner。'), code('claude')],
          [p('想在任何資料夾使用，請把技能複製到使用者技能資料夾：'), code('cp -r .agents/skills/snowinfo-trip-planner ~/.claude/skills/')],
        ],
      },
      {
        id: 'claude-app', name: 'Claude App',
        steps: [
          [p('下載技能壓縮檔：'), link('snowinfo-trip-planner.zip', SKILL_ZIP, true)],
          [p('在 Claude（網頁或桌面版）開啟「設定 → 功能」，啟用「技能」並上傳壓縮檔。')],
          [p('開新對話提問。App 無法執行小工具，Claude 會改為讀取本站的 JSON 檔，算出相同的數字。')],
        ],
      },
      {
        id: 'codex', name: 'Codex CLI',
        steps: [
          [p('下載專案。Codex 會讀取 .agents/skills 中的技能。'), code(CLONE)],
          [p('啟動 Codex 並提問，或輸入 $snowinfo-trip-planner（用 /skills 列出所有技能）。'), code('codex')],
          [p('想在任何地方使用，請複製到使用者技能資料夾：'), code('cp -r .agents/skills/snowinfo-trip-planner ~/.agents/skills/')],
        ],
      },
      {
        id: 'gemini', name: 'Gemini CLI',
        steps: [
          [p('下載專案。Gemini CLI 會讀取 .agents/skills 中的技能。'), code(CLONE)],
          [p('啟動 Gemini，確認技能出現在清單中，然後提問。'), code('gemini\n/skills list')],
          [p('想在任何地方使用，請連結到使用者技能：'), code('gemini skills link .agents/skills/snowinfo-trip-planner')],
        ],
      },
      {
        id: 'chat', name: 'ChatGPT／Gemini App',
        steps: [
          [p('建立自訂 GPT 或 Gem，把以下三個檔案貼到指示中（或作為知識檔上傳）：'), link('SKILL.md', `${RAW}/SKILL.md`), link('references/data.md', `${RAW}/references/data.md`), link('references/planning.md', `${RAW}/references/planning.md`)],
          [p('開啟網頁瀏覽，讓它能讀取 https://yennj12.js.org/SnowInfo/data/ 並搜尋住宿。')],
          [p('開始提問。沒有小工具時回答較慢，建議一次問少一點雪場。')],
        ],
      },
    ],
    askTitle: '可以這樣問',
    asks: [
      '兩個初學者加一個滑得不錯的人，2027 年 2 月 10 到 14 日住札幌、沒有開車，去哪些雪場？大概要花多少？',
      '札幌出發、一日來回、含巴士一萬日圓以內、適合練刻滑的雪場？',
      '手稻現在有開嗎？這個資訊有多可靠？',
      '一月下旬帶小孩在二世谷玩 5 天，幫我排行程並找離纜車近的住宿。',
      '未來三天旭川附近哪裡最有機會滑到粉雪？',
      '二月從東京搭新幹線去滑雪兩天，湯澤還是白馬好？大概要花多少？',
      '大阪或京都出發、搭巴士一日來回，有哪些適合初學者的雪場？',
    ],
    limitsTitle: '注意事項',
    limits: [
      'SnowInfo 沒有住宿、機票、火車或裝備租借的價格。助理會即時搜尋，並應註明來源與日期。',
      '營業狀態是依雪季日期與模型雪況推估，除非已依官方消息確認。出發前請查看雪場官網。',
      '積雪深度是天氣模型在雪場位置的估計，不是實測，常比雪道上少。',
      '票價與巴士價格只代表讀取當季的資訊。稽核會標示舊資料與旅行套裝價格。',
      '小工具以英文輸出，因為這是給助理讀的；助理會用你的語言回答。',
    ],
  },
};

const WHO = { you: '🧑', ai: '🤖', tool: '⌨️' } as const;

function SetupTabs({ setups, lang }: { setups: Setup[]; lang: Lang }) {
  const [tab, setTab] = useState(setups[0]!.id);
  const current = setups.find((s) => s.id === tab) ?? setups[0]!;
  return (
    <div class="setup">
      <div class="setup__tabs" role="tablist" aria-label={COPY[lang].setupTitle}>
        {setups.map((s) => (
          <button
            key={s.id} type="button" role="tab" id={`setup-tab-${s.id}`} aria-controls="setup-panel"
            aria-selected={s.id === current.id} class="setup__tab" onClick={() => setTab(s.id)}
          >
            {s.name}
          </button>
        ))}
      </div>
      <div id="setup-panel" role="tabpanel" aria-labelledby={`setup-tab-${current.id}`}>
      <ol class="setup__steps">
        {current.steps.map((blocks, i) => (
          <li key={`${current.id}-${i}`}>
            {blocks.map((b, j) =>
              b.kind === 'p' ? <p key={j}>{b.text}</p>
                : b.kind === 'code' ? <CopyBlock key={j} text={b.text} lang={lang} />
                  : (
                    <a key={j} class={b.download ? 'button button--primary' : 'setup__file'} href={b.href} {...(b.download ? { download: true } : { target: '_blank', rel: 'noopener' })}>
                      {b.download ? '⬇ ' : ''}{b.text}
                    </a>
                  ),
            )}
          </li>
        ))}
      </ol>
      </div>
    </div>
  );
}

export function AiPlanner({ lang, today }: { lang: Lang; today?: string }) {
  const c = COPY[lang];
  const demoRef = useRef<HTMLElement>(null);
  useEffect(() => {
    document.title = `${c.title} — SnowInfo`;
    return () => {
      document.title = SITE_TITLE;
    };
  }, [c.title]);
  const dataUrl = new URL('./data/', window.location.href).href;

  return (
    <article class="ai-page">
      <header class="ai-hero">
        <p class="ai-hero__badge">{t(lang, 'ai.badge')}</p>
        <h1>{c.title}</h1>
        <p class="ai-hero__lead">{c.lead}</p>
        <p class="ai-hero__actions">
          <button type="button" class="button button--primary" onClick={() => demoRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            {t(lang, 'ai.tryDemo')}
          </button>
          <a class="button" href={SKILL_ZIP} download>{t(lang, 'ai.download')}</a>
          <a class="button" href={SKILL_REPO} target="_blank" rel="noopener">{t(lang, 'ai.github')} <span aria-hidden="true">↗</span></a>
        </p>
        <ul class="ai-hero__works" aria-label={t(lang, 'ai.worksWith')}>
          {['Claude', 'Codex', 'Gemini', 'ChatGPT'].map((n) => <li key={n}>{n}</li>)}
        </ul>
      </header>

      <section class="landing__section">
        <ul class="ai-can">
          {c.can.map((x) => (
            <li key={x.title} class="ai-can__item">
              <span class="ai-can__icon" aria-hidden="true">{x.icon}</span>
              <h2 class="ai-can__title">{x.title}</h2>
              <p>{x.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section class="landing__section panel" ref={demoRef} aria-labelledby="ai-demo">
        <h2 id="ai-demo">{c.demoTitle}</h2>
        <p class="muted">{c.demoLead}</p>
        <SkillDemo lang={lang} dataUrl={dataUrl} {...(today ? { today } : {})} />
      </section>

      <section class="landing__section" aria-labelledby="ai-session">
        <h2 id="ai-session">{c.sessionTitle}</h2>
        <p class="muted">{c.sessionLead}</p>
        <ol class="session">
          {c.session.map((s, i) => (
            <li key={i} class={`session__step session__step--${s.who}`}>
              <span class="session__who" aria-hidden="true">{WHO[s.who]}</span>
              <div>
                <span class="session__label">{t(lang, `ai.who.${s.who}`)}</span>
                <p>{s.text}</p>
                {s.code && <CopyBlock text={s.code} lang={lang} />}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section class="landing__section panel" aria-labelledby="ai-setup">
        <h2 id="ai-setup">{c.setupTitle}</h2>
        <p class="muted">{c.setupLead}</p>
        <SetupTabs setups={c.setups} lang={lang} />
      </section>

      <section class="landing__section" aria-labelledby="ai-ask">
        <h2 id="ai-ask">{c.askTitle}</h2>
        <ul class="ai-asks">
          {c.asks.map((a) => <li key={a}><CopyBlock text={a} lang={lang} /></li>)}
        </ul>
      </section>

      <section class="landing__section" aria-labelledby="ai-limits">
        <h2 id="ai-limits">{c.limitsTitle}</h2>
        <ul class="ai-limits">
          {c.limits.map((l) => <li key={l}>{l}</li>)}
        </ul>
      </section>
    </article>
  );
}
