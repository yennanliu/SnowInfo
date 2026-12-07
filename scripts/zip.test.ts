import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { zip } from './zip';

const files = [
  { name: 'skill/SKILL.md', data: Buffer.from('---\nname: x\n---\n# 滑雪\n'.repeat(20)) },
  { name: 'skill/scripts/a.mjs', data: Buffer.from('console.log(1)\n') },
];

describe('zip', () => {
  it('writes local headers, a central directory and the end record', () => {
    const buf = zip(files);
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
    const end = buf.length - 22;
    expect(buf.readUInt32LE(end)).toBe(0x06054b50);
    expect(buf.readUInt16LE(end + 10)).toBe(2);
    // First entry: deflated data that inflates back to the file.
    const nameLen = buf.readUInt16LE(26);
    const size = buf.readUInt32LE(18);
    const data = inflateRawSync(buf.subarray(30 + nameLen, 30 + nameLen + size));
    expect(data.equals(files[0]!.data)).toBe(true);
    expect(zip(files).equals(buf)).toBe(true); // reproducible
  });

  it('is read by the standard unzip tool, when there is one', () => {
    let hasUnzip = true;
    try {
      execFileSync('unzip', ['-v'], { stdio: 'ignore' });
    } catch {
      hasUnzip = false;
    }
    if (!hasUnzip) return;
    const path = join(mkdtempSync(join(tmpdir(), 'zip-')), 't.zip');
    writeFileSync(path, zip(files));
    expect(execFileSync('unzip', ['-t', path]).toString()).toMatch(/No errors detected/);
    expect(execFileSync('unzip', ['-p', path, 'skill/scripts/a.mjs']).toString()).toBe('console.log(1)\n');
  });
});
