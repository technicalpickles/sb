import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

describe('owner-approved: the repository around it', () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

  it('has no workflow job that would post a check named owner-approved', () => {
    const files = readdirSync(new URL('../.github/workflows', import.meta.url));
    for (const file of files) {
      expect(read(`.github/workflows/${file}`), file).not.toMatch(/^\s+(owner-approved:|(- )?name:\s*['"]?owner-approved['"]?\s*$)/m);
    }
  });

  it('requires the status from GitHub Actions and no other app', () => {
    const { rules } = JSON.parse(read('.github/rulesets/main-owner-approved.json'));
    const { parameters } = rules.find((rule: { type: string }) => rule.type === 'required_status_checks');
    expect(parameters.required_status_checks).toContainEqual({ context: 'owner-approved', integration_id: 15368 });
  });
});
