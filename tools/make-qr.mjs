// Writes src/qr.js: the QR code on the back of the card, as rows of 0 and 1.
//   node tools/make-qr.mjs [url]
import QR from 'qrcode';
import { writeFileSync } from 'node:fs';

const url = process.argv[2] ?? 'https://chimneys.ai';
const { modules } = QR.create(url, { errorCorrectionLevel: 'M' });
const rows = [];
for (let y = 0; y < modules.size; y++) {
  let row = '';
  for (let x = 0; x < modules.size; x++) row += modules.get(x, y) ? '1' : '0';
  rows.push(row);
}
writeFileSync(
  new URL('../src/qr.js', import.meta.url),
  `// ${url} as a QR code (error correction M). Made by tools/make-qr.mjs; do not edit.\nexport const qr = ${JSON.stringify({ url, size: modules.size, rows }, null, 2)};\n`,
);
console.log(url, `${modules.size}×${modules.size}`);
