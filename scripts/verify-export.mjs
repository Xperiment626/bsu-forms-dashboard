/**
 * Verifies a generated .xlsx: resolves cell styles properly (cellXfs only, not
 * cellStyleXfs) and decodes date serials so a day-shift cannot hide.
 *
 * Usage:
 *   node scripts/verify-export.mjs <file.xlsx> ["Column name=YYYY-MM-DD"]
 *
 * The optional second argument asserts that a date-only column holds exactly the
 * expected day as a whole serial number — which is how a timezone regression in the
 * export gets caught instead of silently shifting every date by a day.
 */
import fs from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';

const file = process.argv[2];
const expectDateOnly = process.argv[3];

if (!file) {
  console.error('usage: node scripts/verify-export.mjs <file.xlsx> ["Column=YYYY-MM-DD"]');
  process.exit(1);
}

const files = unzipSync(new Uint8Array(fs.readFileSync(file)));
const xml = (name) => strFromU8(files[name]);

const shared = [...xml('xl/sharedStrings.xml').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(
  (m) => m[1],
);

// numFmtId -> formatCode
const styles = xml('xl/styles.xml');
const numFmts = Object.fromEntries(
  [...styles.matchAll(/<numFmt[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]+)"/g)].map((m) => [
    m[1],
    m[2],
  ]),
);
// Only the cellXfs block maps a cell's s="n" to a format, and the mapping is
// positional — so every <xf> must be counted, including ones with no numFmtId.
// Skipping those shifts every later index and silently inverts the whole map.
const cellXfsBlock = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)[1];
const cellXfs = [...cellXfsBlock.matchAll(/<xf\b[^>]*>/g)].map(
  (m) => /numFmtId="(\d+)"/.exec(m[0])?.[1] ?? '0',
);
const formatFor = (s) => numFmts[cellXfs[s ?? 0]] ?? '(general)';

const sheet1 = xml('xl/worksheets/sheet1.xml');
const headerRow = /<row r="1"[\s\S]*?<\/row>/.exec(sheet1)[0];
const headers = {};
for (const m of headerRow.matchAll(/<c r="([A-Z]+)1"[^>]*t="s"[^>]*><v>(\d+)<\/v>/g)) {
  headers[m[1]] = shared[Number(m[2])];
}

const row2 = /<row r="2"[\s\S]*?<\/row>/.exec(sheet1)[0];
const cells = {};
for (const m of row2.matchAll(/<c r="([A-Z]+)2"([^>]*)>([\s\S]*?)<\/c>/g)) {
  const [, col, attrs, body] = m;
  const t = /t="([^"]+)"/.exec(attrs)?.[1];
  const s = /s="(\d+)"/.exec(attrs)?.[1];
  const raw = /<v>([^<]*)<\/v>/.exec(body)?.[1] ?? '';
  cells[col] = {
    header: headers[col],
    type: t === 's' ? 'string' : t ? t : 'numeric',
    format: formatFor(s ? Number(s) : 0),
    raw,
    text: t === 's' ? shared[Number(raw)] : raw,
  };
}

console.log(`TZ=${process.env.TZ ?? '(system)'}  ${file.split(/[\\/]/).pop()}`);

let failed = false;
for (const [col, cell] of Object.entries(cells)) {
  const isDate = cell.format.includes('yyyy');
  let rendered = cell.text;
  if (isDate && cell.type === 'numeric') {
    const serial = Number(cell.raw);
    // Excel serial 1 = 1900-01-01; 25569 = 1970-01-01. Whole part is the day.
    const asUtc = new Date(Math.round((Math.floor(serial) - 25569) * 86400000));
    const frac = serial - Math.floor(serial);
    rendered = `${asUtc.toISOString().slice(0, 10)}${frac ? ` (+${(frac * 24).toFixed(2)}h frac)` : ''}`;
  }
  console.log(
    `  ${col.padEnd(3)} ${String(cell.header).padEnd(24)} ${cell.type.padEnd(8)} ${cell.format.padEnd(18)} ${rendered}`,
  );
}

if (expectDateOnly) {
  const [name, expected] = expectDateOnly.split('=');
  const cell = Object.values(cells).find((c) => c.header === name);
  if (!cell) {
    console.log(`  FAIL: no column named "${name}"`);
    process.exit(1);
  }
  const serial = Number(cell.raw);
  const actual = new Date(Math.round((Math.floor(serial) - 25569) * 86400000))
    .toISOString()
    .slice(0, 10);
  const whole = Number.isInteger(serial);
  const ok = actual === expected && whole;
  if (!ok) failed = true;
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}: "${name}" expected ${expected}, got ${actual}${whole ? '' : ' (serial not a whole number)'}`,
  );
}

process.exit(failed ? 1 : 0);
