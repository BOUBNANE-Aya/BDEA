/* Build js/gallery-data.js (read by gallery.html and generate-home.js) from the
   client's photo library.

   The library is filed the way the workshop thinks about its work:
     Type de transport / Marque / Modèle  (places, coloris…)
   e.g. "Transport Touristique (TT)/Mercedes Sprinter/2_MB - Luxe Bordo - 17 p".
   The gallery filters follow the same order: type, then brand, then seats and colour.

   One album = one vehicle configuration. ALBUMS below lists them in display order,
   with the facets the filters use and the photo that fronts each stack — always an
   interior shot. Where the client shot the same vehicle twice (a landscape folder and
   a "Portrait" folder), both folders feed one album.

   Reads assets/opt/realisations (the WebP copies the site serves, built by
   optimize-media.js), so it also works on a clone without the masters.

   Run: node scripts/generate-gallery-data.js */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { ROOT, OPT_DIR, URL_ROOT, slugPath } = require('./realisations-path');

const OUT_FILE = path.join(ROOT, 'js', 'gallery-data.js');

/* ── Filter row 1: type de transport, one per top-level folder of the library ── */
const CATEGORIES = {
  tourisme: { label: 'Transport touristique', short: 'Touristique', folder: 'Transport Touristique (TT)' },
  personnel: { label: 'Transport de personnel', short: 'Personnel', folder: 'Transport Personnel (TP)' },
  scolaire: { label: 'Transport scolaire', short: 'Scolaire', folder: 'Transport Scolaire (TS)' },
  vip: { label: 'VIP', short: 'VIP', folder: 'VIP' },
  'semi-vip': { label: 'Semi-VIP', short: 'Semi-VIP', folder: 'Semi-VIP' },
  'vip-special': { label: 'VIP spécial', short: 'VIP spécial', folder: 'Special VIP' },
  pmr: { label: 'Transport PMR', short: 'PMR', folder: 'Disability Vehicule' },
};

/* ── Filter row 2 ── */
const BRANDS = {
  mercedes: 'Mercedes-Benz',
  volkswagen: 'Volkswagen',
  renault: 'Renault',
  fiat: 'Fiat',
  iveco: 'Iveco',
  man: 'MAN',
  jac: 'JAC',
};

/* ── Filter row 4: interior colours, as the client names them in the folder names ── */
const COLORS = {
  noir: { label: 'Noir', swatch: '#1C1C22' },
  bordo: { label: 'Bordo', swatch: '#6E1F2E' },
  gris: { label: 'Gris cuir', swatch: '#8A8A94' },
  tabacco: { label: 'Tabacco', swatch: '#8B5A33' },
  marron: { label: 'Marron', swatch: '#5E412B' },
  rouge: { label: 'Rouge', swatch: '#A32232' },
};

/* ── The albums ──
   from: the library folders that feed the album, each with
     top      the photos that lead, in order: the cover, then the two that peek out
              behind it in the stack. Every cover is a cabin shot, picked by eye.
     outside  shots taken from outside the cabin (door from the street, roof, boot):
              moved to the end of the album
     skip     unusable files (blank frames)
   Photos not listed keep their file order. Seats are the passenger count in the
   folder name ("17 p", "32 P + G + CH"): guide and driver seats are not counted. */
const TT = 'Transport Touristique (TT)';
const TP = 'Transport Personnel (TP)';
const MB_TT = `${TT}/Mercedes Sprinter`;
const VW_NEW = `${TT}/Volkswagen/Volkswagen Crafter New Models 2026`;
const VW_LATEST = `${TT}/Volkswagen/Volkswagen Latest Models`;
const VW_OLD = `${TT}/Volkswagen/Vollswagen Old Models`;

const vw = (id, title, seats, dir, top, outside) =>
  ({ id, title, brand: 'volkswagen', seats, from: [[dir, { top, outside }]] });

const ALBUMS = [
  // ── Transport touristique · Mercedes-Benz Sprinter — gamme Luxe, one album per colour ──
  { id: 'sprinter-luxe-noir', title: 'Sprinter Luxe — Noir', brand: 'mercedes', seats: 17, color: 'noir', from: [
    [`${MB_TT}/1_MB - Luxe Noir - 17 p`, { top: [5, 3, 7], outside: [1, 10] }],
    [`${MB_TT}/2_MB - Luxe Noir Portrait`, { top: [3, 1, 2] }]] },
  { id: 'sprinter-luxe-bordo', title: 'Sprinter Luxe — Bordo', brand: 'mercedes', seats: 17, color: 'bordo', from: [
    [`${MB_TT}/2_MB - Luxe Bordo - 17 p`, { top: [2, 6, 3], outside: [1, 8] }],
    [`${MB_TT}/1_MB - Luxe Bordo portrait`, { top: [2, 1, 3] }]] },
  { id: 'sprinter-luxe-gris', title: 'Sprinter Luxe — Gris cuir', brand: 'mercedes', seats: 17, color: 'gris', from: [
    [`${MB_TT}/2_MB - Luxe Gris Cuire - 17 p`, { top: [3, 1, 6], outside: [7] }],
    [`${MB_TT}/1_MB - Premuim Gris Cuire Portrait`, { top: [1, 2, 3] }]] },
  { id: 'sprinter-luxe-tabacco', title: 'Sprinter Luxe — Tabacco', brand: 'mercedes', seats: 17, color: 'tabacco', from: [
    [`${MB_TT}/2_MB - Luxe Tabacco - 17 p`, { top: [2, 3, 6], outside: [1, 8] }],
    [`${MB_TT}/1_MB - Luxe Marron Portrait`, { top: [2, 1, 3], outside: [4, 5] }]] },
  { id: 'sprinter-premium', title: 'Sprinter Premium', brand: 'mercedes', seats: 17, color: 'noir', from: [
    [`${MB_TT}/1_MB - Sprinter Premuim - 17 p`, { top: [1, 4, 10], outside: [11] }]] },
  { id: 'sprinter-ancien-1', title: 'Sprinter — Ancien modèle 1', brand: 'mercedes', seats: 16, from: [
    [`${MB_TT}/MB - Old model - 16p - M1`, { top: [1, 2, 3] }]] },
  { id: 'sprinter-ancien-2', title: 'Sprinter — Ancien modèle 2', brand: 'mercedes', seats: 17, from: [
    [`${MB_TT}/MB - Old model - 17p - M2`, { top: [1, 3, 4] }]] },
  { id: 'sprinter-ancien-3', title: 'Sprinter — Ancien modèle 3', brand: 'mercedes', seats: 17, from: [
    [`${MB_TT}/MB - Old Model - 17p - M3`, { top: [2, 4, 3], outside: [1] }]] },
  { id: 'sprinter-ancien-4', title: 'Sprinter — Ancien modèle 4', brand: 'mercedes', seats: 17, from: [
    [`${MB_TT}/MB - Old Model - 17p - M4`, { top: [1, 3, 2] }]] },

  // ── Transport touristique · Volkswagen Crafter — 2026 range, latest models, earlier models ──
  { id: 'crafter-2026-noir', title: 'Crafter 2026 — Noir Premium', brand: 'volkswagen', seats: 17, color: 'noir', from: [
    [`${VW_NEW}/VW Crafter - Noir Premuim (17 p + ch)`, { top: [2, 5, 4] }]] },
  { id: 'crafter-2026-marron', title: 'Crafter 2026 — Marron', brand: 'volkswagen', seats: 17, color: 'marron', from: [
    [`${VW_NEW}/VW Crafter - Broown (17 p + ch)`, { top: [5, 3, 4] }]] },
  { id: 'crafter-2026-rouge', title: 'Crafter 2026 — Rouge', brand: 'volkswagen', seats: 11, color: 'rouge', from: [
    [`${VW_NEW}/VW Crafter - Red (11 p + ch)`, { top: [2, 1, 3] }]] },
  vw('crafter-modele-1', 'Crafter — Modèle 1', 17, `${VW_LATEST}/VW Model 1 - 17 P - OK`, [2, 6, 4], [7]),
  vw('crafter-modele-3', 'Crafter — Modèle 3', 17, `${VW_LATEST}/VW Model 3 - 17 P - OK`, [2, 4, 6], [7]),
  vw('crafter-modele-4', 'Crafter — Modèle 4', 18, `${VW_LATEST}/VW Model 4 - 18 P - OK`, [2, 1, 4], [5]),
  vw('crafter-modele-5', 'Crafter — Modèle 5', 18, `${VW_LATEST}/VW Model 5 - 18 P - OK`, [2, 4, 1], [5]),
  vw('crafter-modele-7', 'Crafter — Modèle 7', 18, `${VW_LATEST}/VW Model 7 - 18 P - OK`, [2, 1, 4], [5]),
  vw('crafter-modele-8', 'Crafter — Modèle 8', 18, `${VW_LATEST}/VW Model 8 - 18 p - OK`, [2, 1, 4], [6]),
  vw('crafter-modele-10', 'Crafter — Modèle 10', 17, `${VW_LATEST}/VW Model 10 - 17 P - OK`, [4, 3, 7], [9]),
  vw('crafter-modele-12', 'Crafter — Modèle 12', 17, `${VW_LATEST}/VW Model 12 - 17 P - OK`, [1, 5, 4], [6]),
  vw('crafter-modele-14', 'Crafter — Modèle 14', 20, `${VW_LATEST}/VW Model 14 - 20 P - OK`, [5, 2, 1], [7]),
  vw('crafter-modele-15', 'Crafter — Modèle 15', 20, `${VW_LATEST}/VW Model 15 - 20 P - OK`, [2, 4, 3], [5]),
  vw('crafter-modele-20', 'Crafter — Modèle 20', 11, `${VW_LATEST}/VW Model 20 - 11 P`, [2, 6, 4], [1, 7]),
  vw('crafter-ancien-1', 'Crafter — Ancien modèle 1', 17, `${VW_OLD}/VW - Old Model - M1 - 17p`, [1, 2, 3]),
  vw('crafter-modele-2', 'Crafter — Modèle 2', 17, `${VW_OLD}/VW Model 2 - 17 P`, [2, 4, 6], [7]),
  vw('crafter-modele-6', 'Crafter — Modèle 6', 17, `${VW_OLD}/VW Model 6 - 17 P`, [2, 6, 1], [7]),
  vw('crafter-modele-9', 'Crafter — Modèle 9', 17, `${VW_OLD}/VW Model 9 - 17 P`, [3, 1, 2], [5]),
  vw('crafter-modele-11', 'Crafter — Modèle 11', 17, `${VW_OLD}/VW Model 11 - 17 P - OK`, [2, 5, 1], [6]),
  vw('crafter-modele-13', 'Crafter — Modèle 13', 20, `${VW_OLD}/VW Model 13 - 20 P - OK`, [2, 5, 1], [6]),
  vw('crafter-modele-16', 'Crafter — Modèle 16', 20, `${VW_OLD}/VW Model 16 - 20 P - OK`, [2, 4, 3], [5]),
  vw('crafter-modele-17', 'Crafter — Modèle 17', 18, `${VW_OLD}/VW Model 17 - 18 P`, [1, 3, 2]),

  // ── Transport touristique · other brands ──
  { id: 'master-modele-1', title: 'Master — Modèle 1', brand: 'renault', seats: 17, from: [
    [`${TT}/Renault Master/RM - Transport Touristique - Model 1 - 17 p`, { top: [2, 4, 1], skip: [6, 7] }]] },
  { id: 'master-modele-2', title: 'Master — Modèle 2', brand: 'renault', seats: 17, from: [
    [`${TT}/Renault Master/RM - Transport Touristique - Model 2 - 17 p`, { top: [1, 6, 3], outside: [7] }]] },
  { id: 'minibus-iveco', title: 'Minibus Iveco', brand: 'iveco', seats: 32, from: [
    [`${TT}/Iveco/1_Minibus Iveco -  32 P + G + CH - Transport Touristique`, { top: [4, 8, 7], outside: [1] }]] },
  { id: 'minibus-jac', title: 'Minibus JAC', brand: 'jac', seats: 10, from: [
    [`${TT}/Jac - 10P + c`, { top: [1, 4, 2], outside: [7, 8] }]] },

  // ── Transport de personnel ──
  { id: 'sprinter-navette-aeroport', title: 'Sprinter — Navette aéroport', brand: 'mercedes', from: [
    [`${TP}/Mercedes  Benz/MB - Airport Budas - Transport Personnel`, { top: [4, 3, 6], outside: [1, 2, 10] }]] },
  { id: 'master-modele-3', title: 'Master — Modèle 3', brand: 'renault', seats: 20, from: [
    [`${TP}/Renault Master/New - RM - Model 3 - Transport Personnel - 20p`, { top: [4, 1, 2], outside: [5] }]] },
  { id: 'master-modele-4', title: 'Master — Modèle 4', brand: 'renault', seats: 20, from: [
    [`${TP}/Renault Master/New - RM - Model 4 - Transport Personnel - 20p`, { top: [1, 4, 2] }]] },
  { id: 'ducato-modele-3', title: 'Ducato — Modèle 3', brand: 'fiat', seats: 14, from: [
    [`${TP}/Fiat Ducato/2_Fiat Ducato - Transport Touristique- 14p - M3`, { top: [3, 1, 2] }]] },
  { id: 'ducato-modele-5', title: 'Ducato — Modèle 5', brand: 'fiat', seats: 14, from: [
    [`${TP}/Fiat Ducato/3_Fiat Ducato - Transport Touristique - 14p - M5`, { top: [2, 3, 4], outside: [1] }]] },
  { id: 'ducato-modele-2', title: 'Ducato — Modèle 2', brand: 'fiat', seats: 15, from: [
    [`${TP}/Fiat Ducato/4_Fiat Ducato - Transport Touristique - 15p - M2`, { top: [1, 5, 3], outside: [6] }]] },
  { id: 'ducato-modele-4', title: 'Ducato — Modèle 4', brand: 'fiat', seats: 14, from: [
    [`${TP}/Fiat Ducato/5_Fiat Ducato - Transport Touristique - 14p - M4`, { top: [1, 4, 2] }]] },
  { id: 'ducato-modele-1', title: 'Ducato — Modèle 1', brand: 'fiat', seats: 15, from: [
    [`${TP}/Fiat Ducato/6_Fiat Ducato - Transport Touristique - 15p + CH - M1`, { top: [1, 2, 4], outside: [5] }]] },
  { id: 'autocar-man-tgl-1', title: 'Autocar MAN TGL — Modèle 1', brand: 'man', seats: 40, from: [
    [`${TP}/Autocar MAN/Autocar MAN TGL -  40 P + G + CH M1 - Transport Personnel (1)`, { top: [2, 5, 3], outside: [1] }]] },
  { id: 'autocar-man-tgl-2', title: 'Autocar MAN TGL — Modèle 2', brand: 'man', seats: 45, from: [
    [`${TP}/Autocar MAN/Autocar MAN TGL -  45 P + G + CH M2 - Transport Personnel`, { top: [2, 5, 3], outside: [1] }]] },

  // ── Transport scolaire ──
  { id: 'master-modele-5', title: 'Master — Modèle 5', brand: 'renault', seats: 26, from: [
    ['Transport Scolaire (TS)/New - RM - Model 5 - Transport Scolaire - 26p + A + CH', { top: [3, 2, 4], outside: [1] }]] },
  { id: 'man-tge-rallonge', title: 'MAN TGE — Rallongé', brand: 'man', seats: 35, from: [
    ['Transport Scolaire (TS)/MAN TGE - TS (35p + ch) - Rallangement', { top: [4, 5, 3], outside: [1] }]] },

  // ── VIP, semi-VIP, VIP spécial ──
  { id: 'sprinter-vip-light', title: 'Sprinter VIP Light', brand: 'mercedes', from: [
    ['VIP/Mercedes Benz/1_MB - Sprinter VIP LIGHT', { top: [5, 1, 2], outside: [7] }],
    ['VIP/Mercedes Benz/2_MB - Sprinter VIP LIGHT Portrait', { top: [1, 3, 2] }]] },
  { id: 'crafter-semi-vip', title: 'Crafter Semi-VIP', brand: 'volkswagen', seats: 17, from: [
    ['Semi-VIP/Volkswagen/VW Crafter - TT - SEMI-VIP (17p)', { top: [2, 5, 1] }]] },
  { id: 'sprinter-vip-rafi', title: 'Sprinter VIP Rafi', brand: 'mercedes', from: [
    ['Special VIP/MB - Sprinter VIP Rafi', { top: [4, 8, 3] }]] },
  { id: 'vito-vip', title: 'Vito VIP', brand: 'mercedes', from: [
    ['Special VIP/MB - VITO - VIP 2021', { top: [2, 1, 3] }]] },
  { id: 'sprinter-tourer-3', title: 'Sprinter Tourer — Modèle 3', brand: 'mercedes', from: [
    ['Special VIP/Mercedes Sprinter/1_MB - Tourer Model 3', { top: [2, 1, 3], outside: [5] }]] },
  { id: 'sprinter-tourer-2', title: 'Sprinter Tourer — Modèle 2', brand: 'mercedes', from: [
    ['Special VIP/Mercedes Sprinter/2_MB - Tourer Model 2', { top: [2, 1, 4], outside: [6] }]] },
  { id: 'sprinter-tourer-1', title: 'Sprinter Tourer — Modèle 1', brand: 'mercedes', from: [
    ['Special VIP/Mercedes Sprinter/3_MB - Tourer Model 1', { top: [1, 2, 3], outside: [5] }]] },

  // ── Transport PMR ──
  { id: 'ducato-pmr', title: 'Ducato — Transport PMR', brand: 'fiat', seats: 10, from: [
    ['Disability Vehicule/1_Fiat Ducato - Disability Vehicle - 10p', { top: [2, 4, 5], outside: [6, 8] }]] },
];

/* ── Facets read off a folder path, for checking the table and for folders it lacks ── */
const CAT_BY_FOLDER = {};
for (const [k, c] of Object.entries(CATEGORIES)) CAT_BY_FOLDER[slugPath(c.folder)] = k;
const BRAND_WORDS = [
  ['mercedes', /\b(mb|mercedes|sprinter|vito)\b/], ['volkswagen', /\b(vw|volkswagen|vollswagen|crafter)\b/],
  ['renault', /\b(rm|renault|master)\b/], ['fiat', /\b(fiat|ducato)\b/], ['iveco', /\biveco\b/],
  ['man', /\b(man|tge|tgl)\b/], ['jac', /\bjac\b/],
];
const inferCat = dir => CAT_BY_FOLDER[dir.split('/')[0]];
const inferBrand = dir => (BRAND_WORDS.find(([, re]) => re.test(dir.replace(/\//g, ' '))) || [])[0];
const inferSeats = dir => { const m = dir.split('/').pop().match(/(\d+)-?p(?:-|$)/); return m ? +m[1] : undefined; };

const problems = [];
const ratioCache = {};

/* Photo numbers present in a served folder, and their width/height ratio. */
async function readDir(dir) {
  const abs = path.join(OPT_DIR, ...dir.split('/'));
  if (!fs.existsSync(abs)) return null;
  const nums = fs.readdirSync(abs).map(f => (f.match(/^(\d+)-600\.webp$/) || [])[1]).filter(Boolean)
    .map(Number).sort((a, b) => a - b);
  const ratios = {};
  for (const n of nums) {
    if (!fs.existsSync(path.join(abs, n + '-1400.webp'))) problems.push(`missing ${dir}/${n}-1400.webp`);
    const m = await sharp(path.join(abs, n + '-600.webp')).metadata();
    ratios[n] = Math.round((m.width / m.height) * 1000) / 1000;
  }
  return { nums, ratios };
}

/* top first, then the other cabin shots, then (album-wide) the outside shots. */
function order(nums, opts) {
  const skip = new Set(opts.skip || []);
  const keep = nums.filter(n => !skip.has(n));
  const top = (opts.top || []).filter(n => keep.includes(n));
  (opts.top || []).filter(n => !keep.includes(n)).forEach(n => problems.push(`top photo ${n} not found`));
  const outside = new Set(opts.outside || []);
  const rest = keep.filter(n => !top.includes(n));
  return { inside: top.concat(rest.filter(n => !outside.has(n))), outside: rest.filter(n => outside.has(n)) };
}

async function buildAlbum(def, rank) {
  const dirs = [], ratio = [], inside = [], outside = [];
  let cat;
  for (const [folder, opts] of def.from) {
    const dir = slugPath(folder);
    const found = await readDir(dir);
    if (!found || !found.nums.length) { problems.push(`${def.id}: no photos in realisations/${dir}`); continue; }
    const c = inferCat(dir);
    if (cat && c !== cat) problems.push(`${def.id}: folders from two transport types`);
    cat = c;
    const r = Object.values(found.ratios);
    if (new Set(r).size > 1) problems.push(`${def.id}: mixed photo shapes in ${dir}`);
    const d = dirs.push(dir) - 1;
    ratio.push(r[0]);
    const o = order(found.nums, opts);
    o.inside.forEach(n => inside.push([d, n]));
    o.outside.forEach(n => outside.push([d, n]));
    claimed.add(dir);
  }
  if (!dirs.length) return null;
  if (!cat) problems.push(`${def.id}: unknown transport type for ${dirs[0]}`);
  if (def.seats !== inferSeats(dirs[0]) && inferSeats(dirs[0])) problems.push(`${def.id}: seats ${def.seats} but folder says ${inferSeats(dirs[0])}`);
  const album = { id: def.id, title: def.title, cat, brand: def.brand };
  if (def.seats) album.seats = def.seats;
  if (def.color) album.color = def.color;
  album.dirs = dirs;
  album.ratio = ratio;
  album.photos = inside.concat(outside);
  album.rank = rank;
  return album;
}

/* A folder the table does not know yet still shows up, with facets read off its name. */
function leafDirs(abs, rel, out) {
  const items = fs.readdirSync(abs);
  if (items.some(f => /-600\.webp$/.test(f))) out.push(rel);
  items.filter(f => fs.statSync(path.join(abs, f)).isDirectory())
    .forEach(f => leafDirs(path.join(abs, f), rel ? rel + '/' + f : f, out));
  return out;
}

const claimed = new Set();

(async () => {
  const albums = [];
  for (let i = 0; i < ALBUMS.length; i++) {
    const a = await buildAlbum(ALBUMS[i], i);
    if (a) albums.push(a);
  }

  for (const dir of leafDirs(OPT_DIR, '', [])) {
    if (claimed.has(dir)) continue;
    const leaf = dir.split('/').pop().replace(/^\d+-/, '');
    const def = {
      id: leaf, title: leaf.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()),
      brand: inferBrand(dir), seats: inferSeats(dir), from: [],
    };
    const found = await readDir(dir);
    const a = { id: def.id, title: def.title, cat: inferCat(dir), brand: def.brand };
    if (def.seats) a.seats = def.seats;
    Object.assign(a, { dirs: [dir], ratio: [Object.values(found.ratios)[0]], photos: found.nums.map(n => [0, n]), rank: 1000 });
    albums.push(a);
    problems.push(`not in ALBUMS (shown with guessed facets and title "${a.title}"): ${dir}`);
  }

  /* Transport type, then table order (which is brand order within a type). */
  const C_ORDER = Object.keys(CATEGORIES);
  albums.sort((a, b) => C_ORDER.indexOf(a.cat) - C_ORDER.indexOf(b.cat) || a.rank - b.rank);
  albums.forEach(a => { delete a.rank; });

  const ids = new Set();
  albums.forEach(a => {
    if (ids.has(a.id)) problems.push(`duplicate album id ${a.id}`);
    ids.add(a.id);
    if (!BRANDS[a.brand]) problems.push(`${a.id}: unknown brand ${a.brand}`);
    if (a.color && !COLORS[a.color]) problems.push(`${a.id}: unknown colour ${a.color}`);
  });

  const categories = {};
  for (const [k, c] of Object.entries(CATEGORIES)) categories[k] = { label: c.label, short: c.short };
  const head = { root: URL_ROOT, categories, brands: BRANDS, colors: COLORS };
  /* One album per line keeps the file readable and its diffs small. */
  const js = '/* Auto-generated by scripts/generate-gallery-data.js — do not hand-edit.\n' +
    '   photos: [index into dirs, photo number]; ratio: width/height of each dir\'s photos. */\n' +
    'const GALLERY = ' + JSON.stringify(head, null, 1).replace(/\n}$/, ',\n "albums": [\n') +
    albums.map(a => '  ' + JSON.stringify(a)).join(',\n') + '\n ]\n};\n';
  fs.writeFileSync(OUT_FILE, js, 'utf8');

  /* ── Report, so the tagging and covers can be reviewed ── */
  const photos = albums.reduce((n, a) => n + a.photos.length, 0);
  console.log(`${albums.length} albums, ${photos} photos -> ${path.relative(ROOT, OUT_FILE)}\n`);
  for (const a of albums) {
    console.log('  %s %s %s %s %s cover=%s',
      a.cat.padEnd(11), a.brand.padEnd(10), a.title.padEnd(30), String(a.seats || '-').padEnd(3),
      (a.color || '').padEnd(8), a.dirs[a.photos[0][0]].split('/').pop() + '/' + a.photos[0][1]);
  }
  if (problems.length) {
    console.log('\nproblems:\n  ' + problems.join('\n  '));
    process.exitCode = 1;
  }
})().catch(e => { console.error(e); process.exit(1); });
