/**
 * Packages the AI skill as dist/snowinfo-trip-planner.zip, so the website can
 * offer it for download (and the Claude app can take it as an upload).
 * Runs after the site build; `npm run skill:zip` runs it on its own.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { folderEntries, zip } from './zip';

export const SKILL = 'snowinfo-trip-planner';
const dir = fileURLToPath(new URL(`../.agents/skills/${SKILL}`, import.meta.url));
const out = fileURLToPath(new URL(`../dist/${SKILL}.zip`, import.meta.url));

/** Tests and type declarations are for this repository, not for the assistant. */
export const skipInZip = (path: string) => /\.test\.mjs$|\.d\.mts$/.test(path);

const entries = folderEntries(dir, SKILL, skipInZip);
mkdirSync(fileURLToPath(new URL('../dist/', import.meta.url)), { recursive: true });
writeFileSync(out, zip(entries));
console.log(`Wrote dist/${SKILL}.zip (${entries.length} files)`);
