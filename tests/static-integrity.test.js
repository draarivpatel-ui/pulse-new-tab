'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');
const html = read('index.html');
const css = read('style.css');
const script = read('script.js');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.DS_Store') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const textExtensions = new Set(['.html', '.css', '.js', '.json', '.md', '.txt', '']);
const textFiles = walk(ROOT).filter((file) => textExtensions.has(path.extname(file)));

function attrs(source) {
  const out = {};
  for (const match of source.matchAll(/([:\w-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)) {
    const raw = match[2];
    out[match[1].toLowerCase()] = raw == null ? '' : raw.replace(/^['"]|['"]$/g, '');
  }
  return out;
}

function tags(source) {
  const out = [];
  const re = /<([a-zA-Z][\w-]*)((?:\s+[:\w-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?\s*>/g;
  for (const match of source.matchAll(re)) {
    out.push({ tag: match[1].toLowerCase(), attrs: attrs(match[2] || ''), raw: match[0] });
  }
  return out;
}

const pageTags = tags(html);

test('document ids are unique', () => {
  const ids = pageTags.map((tag) => tag.attrs.id).filter(Boolean);
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  assert.deepEqual(duplicates, []);
});

test('label and ARIA references point at real ids', () => {
  const ids = new Set(pageTags.map((tag) => tag.attrs.id).filter(Boolean));
  const broken = [];
  for (const tag of pageTags) {
    for (const name of ['for', 'aria-controls', 'aria-labelledby', 'aria-describedby']) {
      const value = tag.attrs[name];
      if (!value) continue;
      for (const token of value.split(/\s+/).filter(Boolean)) {
        if (!ids.has(token)) broken.push(`${tag.tag}[${name}] -> ${token}`);
      }
    }
  }
  assert.deepEqual(broken, []);
});

test('local script and stylesheet references exist', () => {
  const missing = [];
  for (const tag of pageTags) {
    const attr = tag.tag === 'script' ? 'src' : tag.tag === 'link' ? 'href' : null;
    if (!attr || !tag.attrs[attr] || /^(?:https?:|data:|#)/i.test(tag.attrs[attr])) continue;
    const file = tag.attrs[attr].split('#', 1)[0].split('?', 1)[0];
    if (file && !fs.existsSync(path.join(ROOT, file))) missing.push(file);
  }
  assert.deepEqual(missing, []);
});

test('markup loads no external scripts or stylesheets', () => {
  const external = [];
  for (const tag of pageTags) {
    if ((tag.tag === 'script' && tag.attrs.src) || (tag.tag === 'link' && tag.attrs.rel === 'stylesheet' && tag.attrs.href)) {
      const ref = tag.attrs.src || tag.attrs.href;
      if (/^(?:https?:)?\/\//i.test(ref)) external.push(ref);
    }
  }
  assert.deepEqual(external, []);
});

test('there are no inline event handlers or inline script bodies', () => {
  assert.ok(!/\son[a-z]+\s*=/i.test(html));
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>\s*[^<\s]/i.test(html));
});

test('quick-link names are rendered through textContent', () => {
  assert.match(script, /label\.textContent = link\.name/);
  assert.ok(!/label\.innerHTML\s*=\s*link\.name/.test(script));
});

test('innerHTML is limited to the two static icon constants', () => {
  const writes = [...script.matchAll(/\.innerHTML\s*=\s*([^;]+);/g)].map((match) => match[1].trim());
  assert.deepEqual(writes, ['REMOVE_ICON', 'PLUS_ICON']);
});

test('quick-link URL validation accepts only http and https', () => {
  assert.match(script, /parsed\.protocol !== 'http:' && parsed\.protocol !== 'https:'/);
});

test('keyboard shortcuts are disabled while typing or when a dialog is open', () => {
  assert.match(script, /input\|textarea\|select/i);
  assert.match(script, /document\.querySelector\('dialog\[open\]'\)/);
});

test('NASA API key and date values are URL encoded', () => {
  assert.match(script, /encodeURIComponent\(NASA_API_KEY\)/);
  assert.match(script, /encodeURIComponent\(date\)/);
});

test('APOD explanation and titles use textContent rather than HTML parsing', () => {
  for (const snippet of ['apodTitleEl.textContent', "$(\'#apod-heading\').textContent", "$(\'#apod-explain\').textContent"]) {
    assert.ok(script.includes(snippet), snippet);
  }
});

test('page JavaScript parses as valid syntax', () => {
  const run = spawnSync(process.execPath, ['--check', path.join(ROOT, 'script.js')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
});

test('no em dash or en dash in any text file in the repo', () => {
  const bad = [];
  for (const file of textFiles) {
    const buf = fs.readFileSync(file);
    if (buf.includes(Buffer.from([0xe2, 0x80, 0x93])) || buf.includes(Buffer.from([0xe2, 0x80, 0x94]))) bad.push(path.relative(ROOT, file));
  }
  assert.deepEqual(bad, []);
});

test('no email addresses, home paths or vendor key placeholders in text files', () => {
  const bad = [];
  const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
  const home = new RegExp(['\/Us', 'ers\/|\/ho', 'me\/'].join(''));
  const keyPrefix = new RegExp(['(?:ts', 'key-|s', 'k-|gh', 'p_|git', 'hub_pat_|AK', 'IA|x', 'ox|g', 'sk_|nv', 'api-|tv', 'ly-|AI', 'za)'].join(''));
  for (const file of textFiles) {
    const text = fs.readFileSync(file, 'utf8');
    if (email.test(text) || home.test(text) || keyPrefix.test(text)) bad.push(path.relative(ROOT, file));
  }
  assert.deepEqual(bad, []);
});

test('package test script is dependency-free and uses bare node test discovery', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts.test, 'node --test --test-concurrency=1');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});
