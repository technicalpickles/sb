import { readFile } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';
import { SbError } from '../utils/errors.js';

export interface Vault {
  name: string;
  path: string;
}

export interface VaultSettings {
  [key: string]: string;
}

export interface Config {
  vaults: Vault[];
  default?: string;
  settings: Record<string, VaultSettings>;
}

export class ConfigNotFoundError extends SbError {
  constructor() {
    super('Second brain not configured. Run /second-brain:setup first.', 'CONFIG_NOT_FOUND');
    this.name = 'ConfigNotFoundError';
  }
}

export class ConfigManager {
  private homeDir?: string;

  // An explicit homeDir wins over SB_CONFIG_PATH, so tests that pass one stay isolated.
  constructor(homeDir?: string) {
    this.homeDir = homeDir;
  }

  get configPath(): string {
    if (this.homeDir === undefined && process.env.SB_CONFIG_PATH) {
      return process.env.SB_CONFIG_PATH;
    }
    return join(this.home, '.claude', 'second-brain.md');
  }

  private get home(): string {
    return this.homeDir ?? homedir();
  }

  async load(): Promise<Config> {
    let content: string;
    try {
      content = await readFile(this.configPath, 'utf-8');
    } catch (err: unknown) {
      if (err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new ConfigNotFoundError();
      }
      throw err;
    }

    return this.parse(content);
  }

  private parse(content: string): Config {
    const vaults: Vault[] = [];
    let defaultVault: string | undefined;
    let currentSection: string | undefined;
    let currentSettingsVault: string | undefined;
    const settings: Record<string, VaultSettings> = {};

    for (const line of content.split('\n')) {
      // Track which ## section we're in
      const sectionMatch = line.match(/^## (.+)$/);
      if (sectionMatch) {
        currentSection = sectionMatch[1].trim();
        currentSettingsVault = undefined;
        continue;
      }

      // Track ### subsections within Settings
      if (currentSection === 'Settings') {
        const subMatch = line.match(/^### (.+)$/);
        if (subMatch) {
          // Subsection name like "Primary Vault" - normalize to vault name
          currentSettingsVault = subMatch[1].trim().toLowerCase().replace(/\s+vault$/, '');
          if (!settings[currentSettingsVault]) {
            settings[currentSettingsVault] = {};
          }
          continue;
        }

        // Parse settings entries under a vault subsection
        if (currentSettingsVault) {
          const settingMatch = line.match(/^- ([^:]+): (.+)$/);
          if (settingMatch) {
            const key = settingMatch[1].trim().toLowerCase().replace(/\s+/g, '_');
            settings[currentSettingsVault][key] = settingMatch[2].trim();
          }
        }
      }

      // Parse "- name: /path/to/vault" only inside ## Vaults
      if (currentSection === 'Vaults') {
        const vaultMatch = line.match(/^- ([^:]+): (.+)$/);
        if (vaultMatch) {
          vaults.push({ name: vaultMatch[1], path: this.expandTilde(vaultMatch[2].trim()) });
        }
      }

      // Parse "Default: name" (in any section, typically under Vaults)
      if (line.startsWith('Default: ')) {
        defaultVault = line.slice(9).trim();
      }
    }

    return { vaults, default: defaultVault, settings };
  }

  private expandTilde(filePath: string): string {
    if (filePath === '~') {
      return this.home;
    }
    if (filePath.startsWith('~/')) {
      return join(this.home, filePath.slice(2));
    }
    return filePath;
  }

  getVault(config: Config, name?: string): Vault | undefined {
    const lookup = (!name || name === 'default') ? config.default : name;
    if (!lookup) return undefined;
    return config.vaults.find(v => v.name === lookup);
  }
}
