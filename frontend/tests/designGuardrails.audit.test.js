import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const frontendRoot = path.resolve(import.meta.dirname, '..');

describe('Global UI/UX Static Standards (UX-0.1, UX-0.2, UX-0.8)', () => {
  it('enforces Figtree Variable font and 100% root font-size in index.css (UX-0.2)', () => {
    const css = fs.readFileSync(path.join(frontendRoot, 'src/index.css'), 'utf8');
    expect(css).toMatch(/Figtree/i);
    expect(css).toMatch(/font-size:\s*100%/);
  });

  it('registers all 6 design-guardrails ESLint rules in eslint.config.js (UX-0.1, UX-0.7, UX-0.8)', () => {
    const config = fs.readFileSync(path.join(frontendRoot, 'eslint.config.js'), 'utf8');
    expect(config).toContain('design-guardrails/no-arbitrary-tailwind-values');
    expect(config).toContain('design-guardrails/no-unapproved-hex-colors');
    expect(config).toContain('design-guardrails/no-slash-labels');
    expect(config).toContain('design-guardrails/no-raw-html-controls');
    expect(config).toContain('design-guardrails/no-unpaired-outline-none');
    expect(config).toContain('design-guardrails/require-reduced-motion-safe');
  });

  it('uses approved DESIGN.md brand tokens (#0F766E, #F68E61, #F8FAFC) in index.css (UX-0.1)', () => {
    const css = fs.readFileSync(path.join(frontendRoot, 'src/index.css'), 'utf8');
    expect(css.toLowerCase()).toContain('#0f766e');
    expect(css.toLowerCase()).toContain('#f68e61');
    expect(css.toLowerCase()).toContain('#f8fafc');
  });
});
