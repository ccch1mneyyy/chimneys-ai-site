// Cuts 朱雀仿宋 (Zhuque Fangsong, SIL OFL) down to the characters this site actually uses,
// and stamps a content hash query (?v=...) into index.html & src/style.css so browsers/CDNs
// never serve a stale subset after copy edits.
// Run again whenever the copy changes:  npm run fonts
// Needs tools/raw/zhuque/ZhuqueFangsong-Regular.ttf (github.com/TrionesType/zhuque, releases).
import subsetFont from 'subset-font';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sources = [
  'index.html',
  'card/index.html',
  'tools/og.html',
  ...readdirSync(join(root, 'src'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => `src/${f}`),
];
const text = new Set();
for (const f of sources) for (const ch of readFileSync(join(root, f), 'utf8')) if (ch.codePointAt(0) > 0x2000) text.add(ch);
// Include pixel companion state titles from deepy-all.json
const deepy = JSON.parse(readFileSync(join(root, 'src/assets/deepy-all.json'), 'utf8'));
for (const item of deepy.list ?? []) {
  for (const ch of item.title ?? '') if (ch.codePointAt(0) > 0x2000) text.add(ch);
}
// punctuation and digits the serif should own even where Latin falls to Cormorant
for (const ch of '，。：；、！？（）「」《》—…·0123456789 ') text.add(ch);

const font = readFileSync(join(root, 'tools/raw/zhuque/ZhuqueFangsong-Regular.ttf'));
const out = await subsetFont(font, [...text].join(''), { targetFormat: 'woff2' });
mkdirSync(join(root, 'public/fonts'), { recursive: true });
writeFileSync(join(root, 'public/fonts/zhuque-fangsong.woff2'), out);

const hash = createHash('sha256').update(out).digest('hex').slice(0, 8);
for (const rel of ['index.html', 'src/style.css', 'src/card.css']) {
  const p = join(root, rel);
  const src = readFileSync(p, 'utf8');
  const next = src.replace(/\/fonts\/zhuque-fangsong\.woff2(?:\?v=[0-9a-f]+)?/g, `/fonts/zhuque-fangsong.woff2?v=${hash}`);
  if (next !== src) writeFileSync(p, next);
}
console.log(`${text.size} glyphs → ${(out.length / 1024).toFixed(1)} KB (?v=${hash})`);
