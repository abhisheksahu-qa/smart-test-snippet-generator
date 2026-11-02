const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { analyzeGaps } = require('../out/gapAdvisor.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'examples', 'registration.html'), 'utf8');
const spec = fs.readFileSync(path.join(__dirname, '..', 'examples', 'registration.spec.ts'), 'utf8');

test('finds five missing native HTML validation checks', () => {
  const result = analyzeGaps(html, spec);
  assert.equal(result.candidateCount, 5);
  assert.equal(result.gaps.length, 5);
  assert.equal(result.possiblyCovered.length, 0);
  assert.deepEqual(result.gaps.map(x => x.kind), ['required-empty', 'invalid-email', 'required-empty', 'below-min', 'above-max']);
});

test('code uses source-backed id and native invalidity assertion', () => {
  const result = analyzeGaps(html, spec);
  assert.match(result.gaps[1].code, /page\.locator\("input\[id=\\"email\\"\]"\)/);
  assert.match(result.gaps[1].code, /not-an-email/);
  assert.match(result.gaps[1].code, /\.toBeInvalid\(\)/);
  assert.match(result.gaps[3].code, /"17"/);
  assert.match(result.gaps[4].code, /"101"/);
});

test('recognizes probable existing coverage in one test block', () => {
  const existing = `test('required email', async ({page}) => {
    await page.locator('input[id="email"]').fill('');
    await expect(page.locator('input[id="email"]')).toBeInvalid();
  });`;
  const result = analyzeGaps(html, existing);
  assert.equal(result.possiblyCovered.filter(x => x.kind === 'required-empty').length, 1);
  assert.equal(result.gaps.length, 4);
});

test('skips inputs without unique stable selectors', () => {
  const result = analyzeGaps('<input type="email" required><input type="email" required>', '');
  assert.equal(result.gaps.length, 0);
  assert.equal(result.skipped, 2);
});

test('ignores disabled and hidden fields', () => {
  const result = analyzeGaps('<input id="hidden" type="hidden" required><input id="disabled" type="email" required disabled>', '');
  assert.equal(result.gaps.length, 0);
});

test('prevents duplicate id selectors from being treated as unique', () => {
  const result = analyzeGaps('<input id="same" type="email" required><input id="same" type="email" required>', '');
  assert.equal(result.gaps.length, 0);
  assert.equal(result.skipped, 2);
});

test('does not invent boundary conditions without actual number attributes', () => {
  const result = analyzeGaps('<input id="age" type="number" required>', '');
  assert.deepEqual(result.gaps.map(x => x.kind), ['required-empty']);
});

test('escapes special characters in selectors', () => {
  const result = analyzeGaps('<input id="hello&amp;bye" type="email" required>', '');
  assert.equal(result.gaps.length, 2);
  assert.match(result.gaps[0].locator, /hello&bye/);
});
