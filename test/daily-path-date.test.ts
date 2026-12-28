import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { runCli } from './helpers/run-cli.js';

describe('sb daily path --date', () => {
  let home: string;
  let vault: string;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'sb-daily-date-'));
    vault = join(home, 'vault');
    await mkdir(join(vault, '.obsidian'), { recursive: true });
    await writeFile(join(vault, '.obsidian', 'daily-notes.json'), JSON.stringify({ folder: 'Fleeting' }));
    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'second-brain.md'), `## Vaults\n- test: ${vault}\nDefault: test\n`);
  });

  afterEach(async () => {
    await rm(home, { recursive: true });
  });

  it('prints the path for the given day', () => {
    const r = runCli(['daily', 'path', '--date', '2026-01-02'], { home });
    expect(r.code).toBe(0);
    expect(r.stdout.trim()).toBe(join(vault, 'Fleeting', '2026-01-02.md'));
  });

  it('still prints today without --date', () => {
    const r = runCli(['daily', 'path'], { home });
    expect(r.code).toBe(0);
    expect(r.stdout.trim()).toMatch(/Fleeting\/\d{4}-\d{2}-\d{2}\.md$/);
  });

  it('rejects an impossible date with a one-line error', () => {
    const r = runCli(['daily', 'path', '--date', '2026-02-30'], { home });
    expect(r.code).toBe(1);
    expect(r.stderr).toBe('Invalid date "2026-02-30": expected YYYY-MM-DD\n');
  });

  it('rejects a non-date with a one-line error', () => {
    const r = runCli(['daily', 'path', '--date', 'nope'], { home });
    expect(r.code).toBe(1);
    expect(r.stderr).toBe('Invalid date "nope": expected YYYY-MM-DD\n');
  });
});
