#!/usr/bin/env node
/**
 * Asks an AI assistant each question in evals/questions.json, in this
 * repository (where it finds the snowinfo-trip-planner skill), saves the
 * answers and grades them with evals/grade.mjs.
 *
 *   node evals/run.mjs                      # Claude Code (claude -p), every question
 *   node evals/run.mjs --agent codex        # Codex CLI (codex exec)
 *   node evals/run.mjs --only audit-teine,open-now-zh
 *   node evals/run.mjs --grade evals/results/claude-2026-12-07T09-00-00
 *                                           # regrade saved answers, no AI calls
 *
 * Exits 1 when any answer fails a check. Answers and report.md go to
 * evals/results/<agent>-<time>/ (not committed).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { explainable, grade, loadData, report } from './grade.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

/** Read-only tools only: the skill's helper script, file reads and web lookups for hotels. */
const AGENTS = {
  claude: (q) => ['claude', ['-p', q, '--output-format', 'text', '--allowedTools', 'Bash(node:*)', 'Read', 'Glob', 'Grep', 'Skill', 'WebSearch', 'WebFetch']],
  codex: (q, out) => ['codex', ['exec', '--skip-git-repo-check', '--sandbox', 'read-only', '--output-last-message', out, q]],
};

const agentName = opt('agent') ?? 'claude';
const regrade = opt('grade');
if (!regrade && !AGENTS[agentName]) {
  console.error(`Unknown agent "${agentName}". Use one of: ${Object.keys(AGENTS).join(', ')}`);
  process.exit(2);
}
const only = new Set((opt('only') ?? '').split(',').filter(Boolean));
const questions = JSON.parse(readFileSync(join(root, 'evals/questions.json'), 'utf-8')).filter((q) => !only.size || only.has(q.id))
  // Regrading: only the questions that have a saved answer.
  .filter((q) => !regrade || existsSync(join(regrade, `${q.id}.md`)));
const dir = regrade ?? join(root, 'evals/results', `${agentName}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}`);
mkdirSync(dir, { recursive: true });

const data = loadData(root);
const ok = explainable(data);
const results = [];
for (const q of questions) {
  const file = join(dir, `${q.id}.md`);
  if (!regrade) {
    process.stdout.write(`${q.id}… `);
    const [cmd, cmdArgs] = AGENTS[agentName](q.question, file);
    const run = spawnSync(cmd, cmdArgs, { cwd: root, encoding: 'utf-8', timeout: 10 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 });
    if (run.error || run.status !== 0) {
      console.log(`failed to run: ${run.error?.message ?? run.stderr.slice(0, 300)}`);
      results.push({ id: q.id, pass: false, checks: [{ name: 'ran', pass: false, detail: (run.error?.message ?? run.stderr).slice(0, 200) }] });
      continue;
    }
    if (agentName === 'claude') writeFileSync(file, run.stdout);
  }
  if (!existsSync(file)) {
    results.push({ id: q.id, pass: false, checks: [{ name: 'ran', pass: false, detail: 'no saved answer' }] });
    continue;
  }
  const r = grade(readFileSync(file, 'utf-8'), q, data, ok);
  results.push(r);
  if (!regrade) console.log(r.pass ? 'pass' : `fail (${r.checks.filter((c) => !c.pass).map((c) => c.name).join(', ')})`);
}

const md = report(results);
writeFileSync(join(dir, 'report.md'), md);
console.log(`\n${md}\nAnswers and report: ${dir}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
process.exit(results.every((r) => r.pass) ? 0 : 1);
