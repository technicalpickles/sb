import type { Vault } from '../services/ConfigManager.js';
import { ObsidianParser } from '../services/ObsidianParser.js';
import { DailyNoteManager } from '../services/DailyNoteManager.js';
import { InvalidInputError } from '../utils/errors.js';

export interface DailyAppendArgs {
  section: string;
  content: string;
}

export interface DailyAppendResult {
  path: string;
  section: string;
  /** Whether today's daily note had to be created (from the vault's daily-note
   * template, if configured) because it didn't exist yet. */
  created: boolean;
}

async function manager(vault: Vault): Promise<DailyNoteManager> {
  const obsConfig = await new ObsidianParser(vault.path).load();
  return new DailyNoteManager(vault.path, obsConfig);
}

/** Parse a strict YYYY-MM-DD string into a local-time Date. Throws on anything else, including impossible dates like 2026-02-30. */
export function parseDailyDate(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const [y, mo, d] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [];
  const date = new Date(y ?? NaN, (mo ?? 1) - 1, d ?? 1);
  if (!m || date.getFullYear() !== y || date.getMonth() !== mo! - 1 || date.getDate() !== d) {
    throw new InvalidInputError(`Invalid date "${value}": expected YYYY-MM-DD`);
  }
  return date;
}

/** Path to a daily note: today's, or the given YYYY-MM-DD day's. */
export async function dailyPath(vault: Vault, date?: string): Promise<string> {
  return (await manager(vault)).dailyPath(date ? parseDailyDate(date) : undefined);
}

/** Preview a daily append: the target path, section, and content (no write). */
export async function dailyAppendPreview(
  vault: Vault,
  args: DailyAppendArgs,
): Promise<Omit<DailyAppendResult, 'created'> & { content: string }> {
  const path = (await manager(vault)).dailyPath();
  return { path, section: args.section, content: args.content };
}

/** Append content to a section of today's daily note, creating the note first if needed. */
export async function dailyAppend(vault: Vault, args: DailyAppendArgs): Promise<DailyAppendResult> {
  const mgr = await manager(vault);
  const path = mgr.dailyPath();
  const { created } = await mgr.appendToSection(path, args.section, args.content);
  return { path, section: args.section, created };
}
