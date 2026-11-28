// Verifies en.js / ar.js have the same keys and that every t('key') used in src exists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = async (f) => (await import(pathToFileURL(path.join(root, 'src/i18n', f)).href)).default;
const en = await load('en.js');
const ar = await load('ar.js');

const PLURAL = /\.(zero|one|two|few|many|other)$/;
const base = (k) => k.replace(PLURAL, '');
const problems = [];

// 1. same keys (plural suffixes are language-specific; compare the bases)
const enBase = new Set(Object.keys(en).map(base));
const arBase = new Set(Object.keys(ar).map(base));
for (const k of enBase) if (!arBase.has(k)) problems.push(`missing in ar: ${k}`);
for (const k of arBase) if (!enBase.has(k)) problems.push(`missing in en: ${k}`);
for (const b of new Set([...Object.keys(ar)].filter((k) => PLURAL.test(k)).map(base))) {
  if (!ar[`${b}.other`]) problems.push(`ar plural without .other: ${b}`);
  if (!en[`${b}.other`]) problems.push(`en plural without .other: ${b}`);
}

// 2. every used key exists
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(jsx?|mjs)$/.test(e.name) && !p.includes(`${path.sep}i18n${path.sep}`)) files.push(p);
  }
})(path.join(root, 'src'));

const has = (k) => k in en || `${k}.other` in en;
const dynamic = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\b(?:t|tn)\(\s*(['"`])([^'"`]+)\1/g)) {
    const key = m[2];
    if (key.includes('${')) { dynamic.add(`${path.relative(root, f)}: ${key}`); continue; }
    if (!has(key)) problems.push(`unknown key "${key}" in ${path.relative(root, f)}`);
  }
}

// 3. dynamic prefixes: make sure at least one key exists for each prefix
for (const d of dynamic) {
  const m = d.match(/: ([^$]*)\$\{/);
  const prefix = m?.[1];
  if (prefix && !Object.keys(en).some((k) => k.startsWith(prefix))) problems.push(`no keys for dynamic prefix "${prefix}" (${d})`);
}

if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} problem(s). (${dynamic.size} dynamic key patterns not individually checked)`);
  process.exit(1);
}
console.log(`i18n OK - ${Object.keys(en).length} en keys, ${Object.keys(ar).length} ar keys, ${files.length} files scanned, ${dynamic.size} dynamic patterns.`);
