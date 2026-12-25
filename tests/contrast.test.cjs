const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root } = require('./helpers.cjs');

const css = fs.readFileSync(path.join(root, 'app/page/page.module.css'), 'utf8');
const tokens = fs.readFileSync(path.join(root, 'app/tokens.css'), 'utf8');

// Follows var() to the value declared in the light theme, which comes first.
function resolve(value) {
  return value.replace(/var\((--[\w-]+)\)/g, (_, name) => {
    const declared = tokens.match(new RegExp(`${name}: ([^;]+);`));
    assert.ok(declared, `${name} is not a token`);
    return resolve(declared[1]);
  });
}

// Relative luminance of an in-gamut oklch() colour.
function luminance([l, c, h]) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  const rgb = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z].map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
const contrastWithWhite = (colour) => 1.05 / (luminance(colour) + 0.05);

function gradientStops(selector) {
  const rule = css.match(new RegExp(`\\n\\${selector} \\{([^}]*)\\}`));
  assert.ok(rule, `${selector} rule not found`);
  const gradient = rule[1].match(/background: linear-gradient\((.*)\);/);
  assert.ok(gradient, `${selector} has no gradient`);
  const stops = [...resolve(gradient[1]).matchAll(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map((match) => match.slice(1).map(Number));
  assert.equal(stops.length, 2, `${selector} gradient should have two oklch() stops`);
  return stops;
}

test('both primary buttons use the same colours', () => {
  assert.deepEqual(gradientStops('.processButton'), gradientStops('.chooseFilesButton'));
});

test('white text on the primary button meets 4.5:1', () => {
  for (const stop of gradientStops('.chooseFilesButton')) {
    const ratio = contrastWithWhite(stop);
    assert.ok(ratio >= 4.5, `${ratio.toFixed(2)}:1`);
  }
});
