#!/usr/bin/env node
// Fast local cache lookup & refresher for Alpha Hub Studio + Google Sheets inventory.
// Usage:
//   node scripts/lookup.mjs --refresh         -> fetches live public Google Sheets CSV tabs into ~/.claude/alphahub-cache/units-snapshot.json
//   node scripts/lookup.mjs <query>           -> searches projects, zones, poster presets, and cached sheet units in < 5ms
//   node scripts/lookup.mjs --preset TL9-96   -> resolves exact project, zone, handover, CSBH policy & Poster preset for a unit code

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_PATH = path.resolve(__dirname, '..', 'references', 'alphahub-index.json');
const CACHE_DIR = path.join(os.homedir(), '.claude', 'alphahub-cache');
const SNAPSHOT_PATH = path.join(CACHE_DIR, 'units-snapshot.json');

const fold = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

function loadIndex() {
  return JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

const CODE_RE = /^[A-ZĐ]{1,5}\d{0,3}[A-Z]?[-.]\d{1,4}[A-Z]?$/i;

function extractUnitsFromCsv(csvText, source) {
  const rows = parseCsv(csvText);
  let headers = null;
  let codeCol = -1;
  const units = [];
  for (let r = 0; r < rows.length; r++) {
    const line = rows[r];
    const maIdx = line.findIndex((c) => /^m[aã]\s*c[aă]n$/i.test(c.trim()));
    if (maIdx >= 0) {
      headers = line;
      codeCol = maIdx;
      continue;
    }
    if (!headers || codeCol < 0) continue;
    const rawCode = (line[codeCol] || '').trim();
    if (!rawCode || !CODE_RE.test(rawCode)) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const h = (headers[c] || `col_${c}`).replace(/\s+/g, ' ').trim();
      const v = (line[c] || '').trim();
      if (v !== '') obj[h] = v;
    }
    units.push({
      code: rawCode.toUpperCase(),
      sourceId: source.sourceId,
      sourceName: source.name,
      projectId: source.projectId,
      tabName: source.tabName,
      gid: source.gid,
      rowNumber: r + 1,
      fields: obj,
    });
  }
  return units;
}

async function refreshCache() {
  const t0 = performance.now();
  const idx = loadIndex();
  const sheetSources = idx.luanCrawlerSources.filter((s) => s.csvUrl);
  const results = await Promise.all(
    sheetSources.map(async (src) => {
      const s0 = performance.now();
      const res = await fetch(src.csvUrl, { redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${src.name} (${src.gid})`);
      const text = await res.text();
      const units = extractUnitsFromCsv(text, src);
      return {
        sourceId: src.sourceId,
        name: src.name,
        gid: src.gid,
        tabName: src.tabName,
        projectId: src.projectId,
        count: units.length,
        fetchMs: Math.round(performance.now() - s0),
        units,
      };
    }),
  );

  const allUnits = results.flatMap((r) => r.units);
  const snapshot = {
    updatedAt: new Date().toISOString(),
    totalUnits: allUnits.length,
    sources: results.map(({ units: _u, ...meta }) => meta),
    units: allUnits,
  };
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(
    JSON.stringify(
      {
        ok: true,
        snapshotPath: SNAPSHOT_PATH,
        totalUnits: allUnits.length,
        elapsedMs: Math.round(performance.now() - t0),
        sources: snapshot.sources,
      },
      null,
      2,
    ),
  );
}

function resolvePreset(codeRaw) {
  const idx = loadIndex();
  const code = String(codeRaw || '').trim().toUpperCase();
  const block = code.split(/[-.]/)[0];
  for (const proj of idx.projects) {
    for (const z of proj.zones || []) {
      const blocks = z.blocks || z.blocksSample || [];
      const matched =
        blocks.includes(block) ||
        (proj.slug === 'vinhomes-sai-gon-park' && z.name === 'GLOBAL PARK' && /^(TL|ĐLCV)/i.test(block)) ||
        (proj.slug === 'vinhomes-sai-gon-park' && z.name === 'IVY PARK' && /^AS/i.test(block));
      if (!matched) continue;
      let preset = z.defaultPosterPreset || (z.posterPresets && z.posterPresets[0]) || null;
      const asNumMatch = /^AS(\d+)/i.exec(block);
      const sxNumMatch = /^SX(\d+)/i.exec(block);
      if (proj.slug === 'vinhomes-sai-gon-park' && z.name === 'IVY PARK' && asNumMatch && Number(asNumMatch[1]) >= 72) {
        preset = 'AS72+ · IVY PARK';
      } else if (proj.slug === 'vinhomes-green-paradise-can-gio' && z.name === 'Vịnh Tiên') {
        if (sxNumMatch && Number(sxNumMatch[1]) >= 2 && Number(sxNumMatch[1]) <= 6) preset = 'SX2-SX6 VT · Vịnh Tiên';
        else if (sxNumMatch) preset = 'KHU SX · Vịnh Tiên';
        else if (/^VT/i.test(block)) preset = 'VT KHU A · Vịnh Tiên';
      } else {
        for (const ov of z.posterPresetOverrides || []) {
          if (ov.blockPrefix.some((p) => block.startsWith(p))) {
            preset = ov.preset;
            break;
          }
        }
      }
      return {
        code,
        block,
        projectId: proj.projectId,
        projectName: proj.name,
        studioUrl: proj.studioUrl,
        createUnitUrl: proj.createUnitUrl,
        zone: z.name,
        handoverDefault: z.defaultHandover || null,
        posterProductType: z.posterProductTypeLabel || proj.posterProductTypeLabel || 'Liền kề',
        posterPreset: preset,
        policyDefault: z.defaultPolicy || (proj.activePolicies?.[0]?.name ?? null),
      };
    }
  }
  return { code, block, matched: false };
}

function searchLocal(query) {
  const t0 = performance.now();
  const idx = loadIndex();
  const q = fold(query);
  const matchedProjects = idx.projects.filter(
    (p) =>
      fold(p.name).includes(q) ||
      fold(p.slug).includes(q) ||
      fold(p.projectId) === q ||
      (p.aliases || []).some((a) => fold(a).includes(q)),
  );
  let matchedUnits = [];
  let snapshotAgeMin = null;
  if (fs.existsSync(SNAPSHOT_PATH)) {
    const snap = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
    snapshotAgeMin = Math.round((Date.now() - Date.parse(snap.updatedAt)) / 60000);
    matchedUnits = (snap.units || []).filter(
      (u) =>
        fold(u.code).includes(q) ||
        fold(u.tabName).includes(q) ||
        Object.values(u.fields || {}).some((v) => fold(v).includes(q)),
    );
  }
  const preset = CODE_RE.test(query.trim()) ? resolvePreset(query) : null;
  console.log(
    JSON.stringify(
      {
        query,
        lookupMs: Number((performance.now() - t0).toFixed(2)),
        snapshotAgeMin,
        preset,
        projects: matchedProjects.map((p) => ({
          projectId: p.projectId,
          name: p.name,
          studioUrl: p.studioUrl,
          unitCount: p.unitCount,
          posterPresets: p.posterPresets,
        })),
        unitsCount: matchedUnits.length,
        units: matchedUnits.slice(0, 25),
      },
      null,
      2,
    ),
  );
}

function parseVnDate(str) {
  const m = String(str || '').match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (!m) return 0;
  const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
  return Date.UTC(y, Number(m[2]) - 1, Number(m[1]));
}

function showLatest(limit = 10) {
  const t0 = performance.now();
  if (!fs.existsSync(SNAPSHOT_PATH)) {
    console.log(JSON.stringify({ ok: false, error: 'Snapshot not found. Run with --refresh first.' }));
    return;
  }
  const snap = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
  const enriched = (snap.units || []).map((u) => {
    const f = u.fields || {};
    const upd = f['Update'] || f['Ngày cập nhật'] || '';
    const missingPoster = !f['Hình căn'] && !f['Link PTG & Hình căn'];
    return {
      code: u.code,
      sourceName: u.sourceName,
      tabName: u.tabName,
      updateDate: upd || null,
      updateTs: parseVnDate(upd),
      missingPoster,
      preset: resolvePreset(u.code),
      fields: f,
    };
  });
  enriched.sort((a, b) => (b.updateTs - a.updateTs) || (Number(b.missingPoster) - Number(a.missingPoster)));
  console.log(
    JSON.stringify(
      {
        lookupMs: Number((performance.now() - t0).toFixed(2)),
        snapshotUpdatedAt: snap.updatedAt,
        latestUnits: enriched.slice(0, limit).map(({ updateTs: _ts, ...rest }) => rest),
      },
      null,
      2,
    ),
  );
}

const args = process.argv.slice(2);
if (args.includes('--refresh')) {
  await refreshCache();
} else if (args[0] === '--preset' && args[1]) {
  console.log(JSON.stringify(resolvePreset(args[1]), null, 2));
} else if (args[0] === '--latest') {
  showLatest(Number(args[1]) || 10);
} else if (args.length) {
  searchLocal(args.join(' '));
} else {
  const idx = loadIndex();
  console.log(
    JSON.stringify(
      {
        updatedAt: idx.updatedAt,
        projects: idx.projects.map((p) => ({ projectId: p.projectId, name: p.name, unitCount: p.unitCount, studioUrl: p.studioUrl })),
        luanCrawlerSources: idx.luanCrawlerSources.map((s) => ({ sourceId: s.sourceId, name: s.name, rowCount: s.rowCount, gid: s.gid })),
        snapshotExists: fs.existsSync(SNAPSHOT_PATH),
      },
      null,
      2,
    ),
  );
}
