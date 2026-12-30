import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NoteBuilder } from '../src/services/NoteBuilder.js';
import { ProvenanceService } from '../src/services/ProvenanceService.js';
import { existsSync } from 'fs';
import { mkdtemp, mkdir, readdir, readFile, rm, stat } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('NoteBuilder', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'sb-test-'));
    await mkdir(join(tempDir, 'Inbox'), { recursive: true });
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true });
  });

  it('creates note with Zettelkasten filename', async () => {
    const builder = new NoteBuilder({
      title: 'Redis over memcached',
      content: 'Redis is better for TTL',
    });

    const result = await builder.create(tempDir, 'Inbox');

    const files = await readdir(join(tempDir, 'Inbox'));
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^\d{12} redis-over-memcached\.md$/);
    expect(result.filename).toBe(files[0]);
  });

  it('includes frontmatter with provenance', async () => {
    const builder = new NoteBuilder({
      title: 'Test note',
      content: 'Content here',
      source: 'conversation:repo=myrepo,branch=main',
    });

    const result = await builder.create(tempDir, 'Inbox');
    const content = await readFile(result.path, 'utf-8');

    expect(content).toContain('---\n');
    expect(content).toContain('captured:');
    expect(content).toContain('source: claude-conversation');
    expect(content).toContain('repo: myrepo');
  });

  it('uses manual source when no source provided', async () => {
    const builder = new NoteBuilder({
      title: 'Manual note',
      content: 'Some content',
    });

    const result = await builder.create(tempDir, 'Inbox');
    const content = await readFile(result.path, 'utf-8');

    expect(content).toContain('source: manual');
  });

  it('strips non-alphanumeric characters from slug', async () => {
    const builder = new NoteBuilder({
      title: "What's the deal with Redis?",
      content: 'Content',
    });

    const result = await builder.create(tempDir, 'Inbox');

    expect(result.filename).toMatch(/whats-the-deal-with-redis\.md$/);
  });

  it('includes title as heading in note body', async () => {
    const builder = new NoteBuilder({
      title: 'My Great Insight',
      content: 'The insight content',
    });

    const result = await builder.create(tempDir, 'Inbox');
    const content = await readFile(result.path, 'utf-8');

    expect(content).toContain('# My Great Insight');
    expect(content).toContain('The insight content');
  });

  it('creates a missing inbox folder', async () => {
    const result = await new NoteBuilder({ title: 'Fresh vault' }).create(tempDir, 'New Inbox');

    expect(await readdir(join(tempDir, 'New Inbox'))).toEqual([result.filename]);
  });

  it('creates a missing nested inbox folder', async () => {
    const result = await new NoteBuilder({ title: 'Nested' }).create(tempDir, 'Areas/Inbox');

    expect(await readdir(join(tempDir, 'Areas', 'Inbox'))).toEqual([result.filename]);
  });

  it('does not create a missing vault folder', async () => {
    const missingVault = join(tempDir, 'no-such-vault');

    await expect(
      new NoteBuilder({ title: 'Wrong vault' }).create(missingVault, 'Inbox'),
    ).rejects.toThrow(/Vault directory not found/);
    await expect(stat(missingVault)).rejects.toThrow();
  });

  it('preview does not create a missing inbox folder', () => {
    const preview = new NoteBuilder({ title: 'Dry run' }).preview(tempDir, 'Missing Inbox');

    expect(preview.path).toContain('Missing Inbox');
    expect(existsSync(join(tempDir, 'Missing Inbox'))).toBe(false);
  });

  it('creates note with auto provenance source', async () => {
    // Simulate what --source auto does: ProvenanceService -> toSourceString -> NoteBuilder
    const provenance = new ProvenanceService();
    const info = provenance.detect();
    const source = provenance.toSourceString(info);

    const builder = new NoteBuilder({
      title: 'Auto provenance note',
      content: 'Content',
      source,
    });

    const result = await builder.create(tempDir, 'Inbox');
    const content = await readFile(result.path, 'utf-8');

    // Running in the sb repo, so should have real git context
    expect(content).toContain('source: claude-conversation');
    expect(content).toContain('repo: sb');
  });

  it('creates note with frontmatter only when no content provided', async () => {
    const builder = new NoteBuilder({
      title: 'Frontmatter only note',
    });

    const result = await builder.create(tempDir, 'Inbox');
    const content = await readFile(result.path, 'utf-8');

    // Should have frontmatter
    expect(content).toContain('---');
    expect(content).toContain('captured:');
    expect(content).toContain('source: manual');

    // Should have title heading
    expect(content).toContain('# Frontmatter only note');

    // Should NOT have the trailing "Captured via" boilerplate
    expect(content).not.toContain('Captured via');
  });

  it('throws when content is provided but empty (gt-eak9)', () => {
    expect(
      () => new NoteBuilder({ title: 'Empty content note', content: '' }),
    ).toThrow(/--content was provided but is empty/);
  });

  it('throws when content is provided but whitespace-only (gt-eak9)', () => {
    expect(
      () => new NoteBuilder({ title: 'Whitespace content note', content: '   \n\t ' }),
    ).toThrow(/--content was provided but is empty/);
  });

  it('allows omitting content for a frontmatter-only note (gt-904u regression)', async () => {
    // Omitting content (undefined) must stay supported, distinct from empty string.
    const builder = new NoteBuilder({ title: 'Intentionally empty body' });
    const result = await builder.create(tempDir, 'Inbox');
    const content = await readFile(result.path, 'utf-8');

    expect(content).toContain('# Intentionally empty body');
    expect(content).not.toContain('--content was provided');
  });

  it('creates note with auto provenance outside git repo', async () => {
    const nonGitDir = await mkdtemp(join(tmpdir(), 'sb-test-nogit-'));
    try {
      const provenance = new ProvenanceService(nonGitDir);
      const info = provenance.detect();
      const source = provenance.toSourceString(info);

      const builder = new NoteBuilder({
        title: 'No git note',
        content: 'Content',
        source,
      });

      const result = await builder.create(tempDir, 'Inbox');
      const content = await readFile(result.path, 'utf-8');

      expect(content).toContain('source: manual');
    } finally {
      await rm(nonGitDir, { recursive: true });
    }
  });
});
