import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { parseDailyDate } from '../src/core/daily.js';
import { DailyNoteManager } from '../src/services/DailyNoteManager.js';
import { ObsidianParser } from '../src/services/ObsidianParser.js';
import { mkdtemp, writeFile, mkdir, readFile, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('DailyNoteManager', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'sb-test-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true });
  });

  it('computes daily path from obsidian config', async () => {
    const obsidianDir = join(tempDir, '.obsidian');
    await mkdir(obsidianDir, { recursive: true });
    await writeFile(
      join(obsidianDir, 'daily-notes.json'),
      JSON.stringify({ folder: 'Fleeting' })
    );

    const parser = new ObsidianParser(tempDir);
    const config = await parser.load();
    const manager = new DailyNoteManager(tempDir, config);
    const path = manager.dailyPath();

    expect(path).toContain('Fleeting');
    expect(path).toMatch(/\d{4}-\d{2}-\d{2}\.md$/);
  });

  it('uses Daily as default folder', () => {
    const manager = new DailyNoteManager(tempDir, {});
    const path = manager.dailyPath();

    expect(path).toContain('Daily');
    expect(path).toMatch(/\d{4}-\d{2}-\d{2}\.md$/);
  });

  it('accepts a custom date', () => {
    const manager = new DailyNoteManager(tempDir, {});
    const path = manager.dailyPath(new Date(2026, 1, 14)); // Feb 14, 2026

    expect(path).toContain('2026-02-14.md');
  });

  it('appends content to existing section', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, [
      '# 2026-02-14',
      '',
      '## Notes',
      '',
      'Some notes here.',
      '',
      '## Links',
      '',
      '- [[existing-link]]',
      '',
      '## Tasks',
      '',
      '- [ ] Do something',
    ].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, '## Links', '- [[new-note]] - Test description');

    const content = await readFile(notePath, 'utf-8');
    expect(content).toContain('[[new-note]]');
    expect(content).toContain('[[existing-link]]');
  });

  it('creates section if missing', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, '# 2026-02-14\n\n## Notes\n\nSome notes.');

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, '## Links', '- [[new-note]]');

    const content = await readFile(notePath, 'utf-8');
    expect(content).toContain('## Links');
    expect(content).toContain('[[new-note]]');
  });

  it('matches an existing heading when section is passed without the leading ##', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, [
      '# 2026-02-14',
      '',
      '## Notes',
      '',
      'Some notes here.',
      '',
      '## Links',
      '',
      '- [[existing-link]]',
      '',
      '## Tasks',
      '',
      '- [ ] Do something',
    ].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'Notes', '- [[new-note]] - Test description');

    const content = await readFile(notePath, 'utf-8');
    const lines = content.split('\n');

    // Must land under the real "## Notes" heading, not as a stray "Notes" block at EOF.
    expect(lines.filter(l => l.trim() === 'Notes')).toHaveLength(0);
    const notesIdx = content.indexOf('## Notes');
    const linksIdx = content.indexOf('## Links');
    const newNoteIdx = content.indexOf('[[new-note]]');
    expect(notesIdx).toBeLessThan(newNoteIdx);
    expect(newNoteIdx).toBeLessThan(linksIdx);
  });

  it('creates a bare section name as a proper ## heading, not a stray text block', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, '# 2026-02-14\n\n## Notes\n\nSome notes.');

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'Links', '- [[new-note]]');

    const content = await readFile(notePath, 'utf-8');
    expect(content).toContain('## Links');
    expect(content).not.toMatch(/^Links$/m);
    expect(content).toContain('[[new-note]]');
  });

  it('preserves content order when appending to middle section', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, [
      '# 2026-02-14',
      '',
      '## Links',
      '',
      '- [[first-link]]',
      '',
      '## Tasks',
      '',
      '- [ ] Do something',
    ].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, '## Links', '- [[second-link]]');

    const content = await readFile(notePath, 'utf-8');
    const linksIdx = content.indexOf('## Links');
    const tasksIdx = content.indexOf('## Tasks');
    const secondLinkIdx = content.indexOf('[[second-link]]');

    expect(linksIdx).toBeLessThan(secondLinkIdx);
    expect(secondLinkIdx).toBeLessThan(tasksIdx);
  });

  it('creates a missing daily note (no template configured) instead of throwing ENOENT', async () => {
    const notePath = join(tempDir, 'Daily', '2026-02-14.md');

    const manager = new DailyNoteManager(tempDir, {});
    const result = await manager.appendToSection(notePath, 'Links', '- [[new-note]]');

    expect(result.created).toBe(true);
    const content = await readFile(notePath, 'utf-8');
    expect(content).toContain('## Links');
    expect(content).toContain('[[new-note]]');
  });

  it('reports created: false when the note already exists', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, '# 2026-02-14\n\n## Links\n\n');

    const manager = new DailyNoteManager(tempDir, {});
    const result = await manager.appendToSection(notePath, 'Links', '- [[new-note]]');

    expect(result.created).toBe(false);
  });

  it('seeds a missing daily note from the configured Obsidian template', async () => {
    const templateDir = join(tempDir, 'Templates');
    await mkdir(templateDir, { recursive: true });
    await writeFile(
      join(templateDir, 'daily.md'),
      ['# Daily', '', '## Notes', '', '## Links', '', '## Tasks', ''].join('\n'),
    );

    const notePath = join(tempDir, 'Daily', '2026-02-14.md');
    const manager = new DailyNoteManager(tempDir, { dailyNotes: { template: 'Templates/daily' } });
    const result = await manager.appendToSection(notePath, 'Links', '- [[new-note]]');

    expect(result.created).toBe(true);
    const content = await readFile(notePath, 'utf-8');
    expect(content).toContain('# Daily');
    const notesIdx = content.indexOf('## Notes');
    const linksIdx = content.indexOf('## Links');
    const newNoteIdx = content.indexOf('[[new-note]]');
    const tasksIdx = content.indexOf('## Tasks');
    expect(notesIdx).toBeLessThan(linksIdx);
    expect(linksIdx).toBeLessThan(newNoteIdx);
    expect(newNoteIdx).toBeLessThan(tasksIdx);
  });

  it('falls back to empty content when the configured template file itself is missing', async () => {
    const notePath = join(tempDir, 'Daily', '2026-02-14.md');
    const manager = new DailyNoteManager(tempDir, { dailyNotes: { template: 'Templates/does-not-exist' } });
    const result = await manager.appendToSection(notePath, 'Links', '- [[new-note]]');

    expect(result.created).toBe(true);
    const content = await readFile(notePath, 'utf-8');
    expect(content).toContain('## Links');
    expect(content).toContain('[[new-note]]');
  });

  // The whitespace assertions below are deliberately exact. The section matcher was
  // fixed earlier without them, and the append still silently ate the blank line
  // before the next heading for weeks, because every existing test only checked
  // ordering and containment.
  it('keeps the blank line before the next heading when appending', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, [
      '# 2026-02-14',
      '',
      '## Notes',
      '',
      '- existing note',
      '',
      '## Work Log',
      '',
      '- did stuff',
      '',
    ].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'Notes', '- [[new-note]] - why');

    expect(await readFile(notePath, 'utf-8')).toBe([
      '# 2026-02-14',
      '',
      '## Notes',
      '',
      '- existing note',
      '- [[new-note]] - why',
      '',
      '## Work Log',
      '',
      '- did stuff',
      '',
    ].join('\n'));
  });

  it('reads as one list across repeated appends', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, ['## Notes', '', '## Tasks', ''].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'Notes', '- first');
    await manager.appendToSection(notePath, 'Notes', '- second');
    await manager.appendToSection(notePath, 'Notes', '- third');

    // A heading-only section still gets its blank line, and three appends produce
    // three adjacent bullets rather than three blank-separated blocks.
    expect(await readFile(notePath, 'utf-8')).toBe([
      '## Notes',
      '',
      '- first',
      '- second',
      '- third',
      '',
      '## Tasks',
      '',
    ].join('\n'));
  });

  it('preserves the trailing newline when appending to the last section', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, ['## Notes', '', '- existing note', ''].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'Notes', '- appended');

    expect(await readFile(notePath, 'utf-8')).toBe(
      ['## Notes', '', '- existing note', '- appended', ''].join('\n'),
    );
  });

  it('does not add a trailing newline the file did not already have', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, ['## Notes', '', '- existing note'].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'Notes', '- appended');

    expect(await readFile(notePath, 'utf-8')).toBe(
      ['## Notes', '', '- existing note', '- appended'].join('\n'),
    );
  });

  it('appends to a subsection without disturbing the parent section boundary', async () => {
    const notePath = join(tempDir, '2026-02-14.md');
    await writeFile(notePath, [
      '## Work Log',
      '',
      '### some-project',
      '',
      '- did stuff',
      '',
      '## Links',
      '',
    ].join('\n'));

    const manager = new DailyNoteManager(tempDir, {});
    await manager.appendToSection(notePath, 'some-project', '- did more stuff');

    expect(await readFile(notePath, 'utf-8')).toBe([
      '## Work Log',
      '',
      '### some-project',
      '',
      '- did stuff',
      '- did more stuff',
      '',
      '## Links',
      '',
    ].join('\n'));
  });
});

describe('parseDailyDate', () => {
  it('parses YYYY-MM-DD as a local date', () => {
    const d = parseDailyDate('2026-01-02');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 0, 2]);
  });

  it.each(['2026-1-2', '2026-02-30', '2026-13-01', 'yesterday', '', '2026-01-02T00:00'])(
    'rejects %j',
    (bad) => {
      expect(() => parseDailyDate(bad)).toThrow(/expected YYYY-MM-DD/);
    },
  );
});
