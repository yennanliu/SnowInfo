/**
 * Builds each Hokkaido resort's ski graph from data/ski-ways/<id>.json, with heights
 * from the GSI elevation tiles, and saves it to public/data/graph/<id>.json when it
 * is good enough for the route planner (see checkGraph). Prints a pass / fail table.
 * Run with `npm run ski-graph`, or `npm run ski-graph -- --report graph.md` to also
 * write the table as Markdown. Rerun it after `npm run ski-ways`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { LatLon } from '../src/data/pistes';
import { buildGraph, checkGraph, mainPart, type GraphCheck } from '../src/data/skiGraph';
import type { SkiWay } from '../src/data/skiWays';
import { loadHeights } from './gsiDem';

const IN_DIR = fileURLToPath(new URL('../data/ski-ways/', import.meta.url));
const OUT_DIR = fileURLToPath(new URL('../public/data/graph/', import.meta.url));

const reportAt = process.argv.indexOf('--report');
const reportFile = reportAt > 0 ? process.argv[reportAt + 1] : undefined;

const resorts = readdirSync(IN_DIR).filter((f) => f.endsWith('.json')).map((f) => ({
  id: f.replace(/\.json$/, ''),
  ways: (JSON.parse(readFileSync(`${IN_DIR}${f}`, 'utf-8')) as { ways: SkiWay[] }).ways,
}));
const height = await loadHeights(resorts.flatMap((r) => r.ways.flatMap((w) => w.line)));
// New points on a run sit between two of its points: read their height where they are.
const elevation = (p: LatLon) => height(p);

mkdirSync(OUT_DIR, { recursive: true });
const rows: { id: string; check: GraphCheck; edges: number }[] = [];
for (const { id, ways } of resorts) {
  const full = buildGraph(ways, elevation);
  const check = checkGraph(full);
  const file = `${OUT_DIR}${id}.json`;
  const graph = mainPart(full);
  if (check.ok) writeFileSync(file, `${JSON.stringify(graph)}\n`);
  else if (existsSync(file)) rmSync(file);
  rows.push({ id, check, edges: graph.edges.length });
}
// Graphs of resorts whose ways are gone.
for (const f of readdirSync(OUT_DIR)) if (!resorts.some((r) => `${r.id}.json` === f)) rmSync(`${OUT_DIR}${f}`);

rows.sort((a, b) => Number(b.check.ok) - Number(a.check.ok) || b.check.runs - a.check.runs);
const passed = rows.filter((r) => r.check.ok).length;
const line = (r: (typeof rows)[number]) =>
  `| ${r.id} | ${r.check.ok ? 'pass' : 'fail'} | ${r.check.runs} | ${r.check.lifts} | ${Math.round(r.check.share * 100)}% | ${r.check.reasons.join('; ')} |`;
const table = ['| Resort | Result | Runs | Lifts | In one piece | Why it fails |', '|---|---|---|---|---|---|', ...rows.map(line)].join('\n');
console.log(table);
console.log(`\n${passed} of ${rows.length} Hokkaido resorts with ski ways have a graph.`);
if (reportFile) writeFileSync(reportFile, `${passed} of ${rows.length} Hokkaido resorts with ski ways pass.\n\n${table}\n`);
