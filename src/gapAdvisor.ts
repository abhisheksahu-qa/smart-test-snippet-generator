/**
 * Offline, deterministic *potential* test-gap analysis for static HTML forms.
 * No web requests, AI calls, browser inspection or repo-wide coverage claims.
 */
export type GapKind = 'required-empty' | 'invalid-email' | 'below-min' | 'above-max';

export interface PotentialGap {
  id: string;
  field: string;
  kind: GapKind;
  title: string;
  evidence: string;
  htmlLine: number;
  locator: string;
  code: string;
  possiblyCovered: boolean;
}

export interface AnalysisResult {
  fieldsExamined: number;
  candidateCount: number;
  gaps: PotentialGap[];
  possiblyCovered: PotentialGap[];
  skipped: number;
}

type Attributes = Record<string, string>;

function decodeHtmlEntities(value: string): string {
  const names: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|quot|apos|lt|gt|nbsp);/gi, (whole, token: string) => {
    const key = token.toLowerCase();
    if (key.startsWith('#')) {
      const number = key.startsWith('#x') ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
      return Number.isInteger(number) && number > 0 && number <= 0x10ffff
        && !(number >= 0xd800 && number <= 0xdfff) ? String.fromCodePoint(number) : whole;
    }
    return names[key] ?? whole;
  });
}

function attributes(raw: string): Attributes {
  const result: Attributes = {};
  // Works with simple, static HTML attributes. Does not execute templates or scripts.
  const attr = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = attr.exec(raw)) !== null) {
    const key = m[1].toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(result, key)) {
      result[key] = decodeHtmlEntities(m[2] ?? m[3] ?? m[4] ?? '');
    }
  }
  return result;
}

function stripMarkup(s: string): string {
  return decodeHtmlEntities(s.replace(/<[^>]*>/g, ' '))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim();
}

function lineNumber(source: string, index: number): number {
  return source.slice(0, index).split('\n').length;
}

function literal(s: string): string { return JSON.stringify(s); }

function cssAttribute(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n|\r/g, '');
}

function refInTest(block: string, field: string, inputId: string, inputName: string): boolean {
  const targets = [field, inputId, inputName].filter(Boolean);
  return targets.some(value => {
    return block.includes(`'${value}'`) || block.includes(`"${value}"`) || block.includes('`' + value + '`');
  });
}

function seenValidation(block: string, kind: GapKind, boundary?: number): boolean {
  if (!/\.toBeInvalid\s*\(/.test(block)) { return false; }
  const fills = [...block.matchAll(/\.fill\(\s*(['"`])([^'"`]*)\1\s*\)/g)].map(m => m[2]);
  switch (kind) {
    case 'required-empty': return fills.includes('');
    case 'invalid-email': return fills.some(value => value.trim() !== '' && !value.includes('@'));
    case 'below-min': return boundary !== undefined && fills.some(value => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) < boundary);
    case 'above-max': return boundary !== undefined && fills.some(value => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) > boundary);
  }
}

function possiblyCovered(spec: string, kind: GapKind, field: string, inputId: string, inputName: string, boundary?: number): boolean {
  // Conservative per-test-block heuristic; does not prove actual execution or coverage.
  const blocks = spec.split(/(?=\b(?:test|it)\s*\(\s*['"`])/);
  return blocks.some(block => refInTest(block, field, inputId, inputName) && seenValidation(block, kind, boundary));
}

export function analyzeGaps(html: string, spec: string): AnalysisResult {
  const labels = new Map<string, string>();
  for (const match of html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label\s*>/gi)) {
    const attrs = attributes(match[1]);
    const text = stripMarkup(match[2]);
    if (attrs.for && text) { labels.set(attrs.for, text); }
  }
  const inputs = [...html.matchAll(/<input\b([^>]*)\/?\s*>/gi)].map(match => ({
    attrs: attributes(match[1]), index: match.index ?? 0
  }));
  const idCounts = new Map<string, number>();
  const nameCounts = new Map<string, number>();
  for (const input of inputs) {
    if (input.attrs.id) { idCounts.set(input.attrs.id, (idCounts.get(input.attrs.id) || 0) + 1); }
    if (input.attrs.name) { nameCounts.set(input.attrs.name, (nameCounts.get(input.attrs.name) || 0) + 1); }
  }
  const all: PotentialGap[] = [];
  let skipped = 0;
  let fieldsExamined = 0;
  for (const input of inputs) {
    const a = input.attrs;
    const type = (a.type || 'text').toLowerCase();
    if (['hidden','submit','button','reset','file','checkbox','radio','image'].includes(type)
       || 'disabled' in a || 'readonly' in a) { continue; }
    fieldsExamined++;
    let locator = '';
    const inputId = a.id ?? '';
    const inputName = a.name ?? '';
    const label = (inputId && labels.get(inputId)) || a['aria-label'] || inputId || inputName;
    if (inputId && idCounts.get(inputId) === 1) {
      // Use unique ID from actual HTML rather than guessing an accessible name.
      locator = `page.locator(${literal('input[id="' + cssAttribute(inputId) + '"]')})`;
    } else if (inputName && nameCounts.get(inputName) === 1) {
      locator = `page.locator(${literal('input[name="' + cssAttribute(inputName) + '"]')})`;
    } else {
      skipped++;
      continue;
    }
    const evidenceAt = lineNumber(html, input.index);
    const fieldName = label || `input at line ${evidenceAt}`;
    const add = (kind: GapKind, title: string, evidence: string, value: string, boundary?: number) => {
      const covered = possiblyCovered(spec, kind, fieldName, inputId, inputName, boundary);
      const code = [
        `// ${title} — suggested from static HTML (${evidence}, line ${evidenceAt}).`,
        '// Paste INSIDE a Playwright test after navigating to this form.',
        `await ${locator}.fill(${literal(value)});`,
        `await expect(${locator}).toBeInvalid();`,
      ].join('\n');
      all.push({ id: `${input.index}:${kind}`, field: fieldName, kind, title,
        evidence, htmlLine: evidenceAt, locator, code, possiblyCovered: covered });
    };
    if ('required' in a && ['text','email','password','tel','search','url','number'].includes(type)) {
      add('required-empty', `${fieldName}: empty required field`, 'required attribute', '');
    }
    if (type === 'email' && !('multiple' in a)) {
      add('invalid-email', `${fieldName}: invalid email format`, 'type="email"', 'not-an-email');
    }
    if (type === 'number') {
      const min = a.min !== undefined && a.min.trim() !== '' ? Number(a.min) : NaN;
      const max = a.max !== undefined && a.max.trim() !== '' ? Number(a.max) : NaN;
      if (Number.isFinite(min)) { add('below-min', `${fieldName}: below minimum`, `min="${a.min}"`, String(min - 1), min); }
      if (Number.isFinite(max)) { add('above-max', `${fieldName}: above maximum`, `max="${a.max}"`, String(max + 1), max); }
    }
  }
  return {
    fieldsExamined,
    candidateCount: all.length,
    gaps: all.filter(x => !x.possiblyCovered),
    possiblyCovered: all.filter(x => x.possiblyCovered),
    skipped
  };
}
