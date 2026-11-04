/* Scan the served photo folders and emit js/gallery-data.js, consumed by gallery.html.

   Every leaf folder becomes one album, shown in the gallery as a stack of photos.
   Albums carry the facets the filters use (brand, seats, categories), and the
   CURATION table decides which interior shot sits on top of each stack.

   Reads assets/opt (the WebP derivatives the site actually serves, built by
   scripts/optimize-media.js), so it also works on a clone without the masters.

   Run: node scripts/generate-gallery-data.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OPT_DIR = path.join(ROOT, 'assets', 'opt');
const OUT_FILE = path.join(ROOT, 'js', 'gallery-data.js');

/* Folders that are not realisations. "Intro and main Page pictures" are exterior
   shots for the home page (no interiors, and #13 is a blank white frame). */
const SKIP = new Set(['MAIN LOGO BDEA', 'Intro and main Page pictures']);

/* ── Brands: filter row 1 ───────────────────────────────────────────── */
const BRANDS = {
  mercedes: 'Mercedes-Benz',
  volkswagen: 'Volkswagen',
  renault: 'Renault',
  iveco: 'Iveco',
  jac: 'JAC',
};

/* ── Categories: filter row 3. `short` is used in album captions. ────── */
const CATEGORIES = {
  tourisme: { label: 'Transport touristique', short: 'Tourisme' },
  scolaire: { label: 'Transport scolaire', short: 'Scolaire' },
  personnel: { label: 'Transport de personnel', short: 'Personnel' },
  vip: { label: 'VIP & semi-VIP', short: 'VIP' },
  atelier: { label: 'Atelier & fabrication', short: 'Atelier' },
};

/* ── Interior colours, shown as a swatch on each album ──────────────── */
const COLORS = {
  noir: { label: 'Noir', swatch: '#1C1C22' },
  'noir-premium': { label: 'Noir Premium', swatch: '#33333D' },
  marron: { label: 'Marron', swatch: '#6B4A2F' },
  bordo: { label: 'Bordo', swatch: '#6E1F2E' },
  gris: { label: 'Gris Cuir', swatch: '#8A8A94' },
  rouge: { label: 'Rouge', swatch: '#A32232' },
  'marron-noir': { label: 'Marron & Noir', swatch: 'linear-gradient(135deg,#6B4A2F 0 50%,#1C1C22 50% 100%)' },
};

/* Per-folder facets; `title` is the album name. Declaration order is display order
   within a brand. Seat counts: add `seats: N`, or end the folder name with "- N P"
   like the Crafter folders and it is picked up automatically. */
const FOLDERS = {
  // ── Mercedes Sprinter — standard range (one album per interior colour) ──
  'MB - Luxe Bordo': { brand: 'mercedes', color: 'bordo', usage: ['vip'], title: 'Sprinter Luxe — Bordo' },
  'MB - Luxe Marron': { brand: 'mercedes', color: 'marron', usage: ['vip'], title: 'Sprinter Luxe — Marron' },
  'MB - Luxe Noir': { brand: 'mercedes', color: 'noir', usage: ['vip'], title: 'Sprinter Luxe — Noir' },
  'MB - Premuim Gris Cuire': { brand: 'mercedes', color: 'gris', usage: ['tourisme'], title: 'Sprinter Premium — Gris Cuir' },
  'MB - Sprinter Premuim': { brand: 'mercedes', color: 'noir-premium', usage: ['tourisme'], title: 'Sprinter Premium — Noir' },

  // ── Mercedes Sprinter — projets spéciaux (one-off builds, no colour range) ──
  'MB - Tourer Model 1': { brand: 'mercedes', usage: ['tourisme'], title: 'Sprinter Tourer — Modèle 1' },
  'MB - Tourer Model 2': { brand: 'mercedes', usage: ['tourisme'], title: 'Sprinter Tourer — Modèle 2' },
  'MB - Tourer Model 3': { brand: 'mercedes', usage: ['tourisme'], title: 'Sprinter Tourer — Modèle 3' },
  'MB - Airport Budas': { brand: 'mercedes', usage: ['personnel', 'tourisme'], title: 'Sprinter — Navette aéroport' },
  'MB - Sprinter VIP LIGHT': { brand: 'mercedes', usage: ['vip'], title: 'Sprinter VIP Light' },
  'MB - Sprinter VIP Rafi': { brand: 'mercedes', usage: ['vip'], title: 'Sprinter VIP Rafi' },

  // ── Volkswagen Crafter — nouveau modèle 2026 (the numbered models follow) ──
  'VW Crafter - Black': { brand: 'volkswagen', color: 'noir', usage: ['vip'], title: 'Crafter 2026 — Noir' },
  'VW Crafter - Broown': { brand: 'volkswagen', color: 'marron', usage: ['vip'], title: 'Crafter 2026 — Marron' },
  'VW Crafter - Red': { brand: 'volkswagen', color: 'rouge', usage: ['vip'], title: 'Crafter 2026 — Rouge' },

  // ── Renault Master ──
  'Renault Master - Model 1': { brand: 'renault', color: 'noir', usage: ['scolaire', 'personnel'], title: 'Renault Master — Noir' },
  'Renault Master - Model 2': { brand: 'renault', color: 'marron', usage: ['scolaire', 'personnel'], title: 'Renault Master — Marron' },

  // ── Single-folder vehicles ──
  'Minibus Iveco': { brand: 'iveco', color: 'marron-noir', usage: ['tourisme'], title: 'Minibus Iveco' },
  'Jac - Marron': { brand: 'jac', color: 'marron', usage: ['personnel'], title: 'JAC — Marron' },

  // ── Atelier ──
  Cleaning: { usage: ['atelier'], title: 'Nettoyage' },
  Electricity: { usage: ['atelier'], title: 'Électricité' },
  Finition: { usage: ['atelier'], title: 'Finition' },
  Menuiserie: { usage: ['atelier'], title: 'Menuiserie' },
  Peintre: { usage: ['atelier'], title: 'Peinture' },
  'Quality control': { usage: ['atelier'], title: 'Contrôle qualité' },
  Soudeur: { usage: ['atelier'], title: 'Soudure' },
};

/* "1_VW Model 10 - 17 P" -> Crafter model 10 (seats come from the "- 17 P" suffix).
   The leading "1_" is the client's own ordering of these folders. */
function crafterFolder(name) {
  const m = name.match(/^(\d+)_VW Model (\d+)\b/i);
  if (!m) return null;
  return {
    brand: 'volkswagen',
    usage: ['tourisme', 'scolaire'],
    title: `Crafter — Modèle ${m[2]}`,
    rank: 1000 + parseInt(m[1], 10),
  };
}

/* Which photo fronts each stack (photo numbers = file names). The business is
   interior work, so every cover is a cabin shot, picked by eye:
     top      the cover, then the two photos that peek out behind it
     outside  exterior views (showroom, door seen from outside, roof): moved last
   Photos not listed keep their file order. Folders not listed fall back to file
   order, so new folders work, just with photo 1 on top. */
const CURATION = {
  'MB - Luxe Bordo': { top: [2, 6, 3], outside: [1] },
  'MB - Luxe Marron': { top: [2, 3, 6], outside: [1] },
  'MB - Luxe Noir': { top: [5, 3, 7], outside: [1] },
  'MB - Premuim Gris Cuire': { top: [3, 1, 6] },
  'MB - Sprinter Premuim': { top: [1, 4, 10] },
  'MB - Tourer Model 1': { top: [1, 2, 3] },
  'MB - Tourer Model 2': { top: [2, 1, 4] },
  'MB - Tourer Model 3': { top: [2, 1, 3] },
  'MB - Airport Budas': { top: [4, 3, 6], outside: [1, 2] },
  'MB - Sprinter VIP LIGHT': { top: [5, 1, 2] },
  'MB - Sprinter VIP Rafi': { top: [4, 8, 3] },
  'VW Crafter - Black': { top: [3, 6, 2], outside: [1] },
  'VW Crafter - Broown': { top: [6, 4, 2], outside: [1] },
  'VW Crafter - Red': { top: [3, 4, 2], outside: [1] },
  '1_VW Model 10 - 17 P': { top: [1, 3, 4] },
  '2_VW Model 4 - 18 P': { top: [1, 2, 4] },
  '3_VW Model 8 - 18 p': { top: [1, 2, 5] },
  '4_VW Model 14 - 20 P': { top: [1, 2, 4] },
  '5_VW Model 13 - 20 P': { top: [1, 2, 4] },
  '6_VW Model 12 - 17 P': { top: [1, 2, 4] },
  '7_VW Model 11 - 17 P': { top: [1, 2, 4] },
  '8_VW Model 16 - 20 P': { top: [2, 4, 1] },
  '9_VW Model 7 - 18 P': { top: [2, 1, 4] },
  '10_VW Model 5 - 18 P': { top: [2, 1, 4] },
  '11_VW Model 1 - 17 P': { top: [2, 1, 6] },
  '12_VW Model 15 - 20 P': { top: [2, 4, 3] },
  '13_VW Model 3 - 17 P': { top: [2, 4, 6] },
  'Renault Master - Model 1': { top: [1, 2, 4] },
  'Renault Master - Model 2': { top: [1, 6, 3] },
  'Minibus Iveco': { top: [4, 8, 7], outside: [1] },
  'Jac - Marron': { top: [1, 4, 2], outside: [7] },
  Cleaning: { top: [3, 5, 4], outside: [1, 2, 6, 7] },
  Electricity: { top: [5, 3, 2] },
  Finition: { top: [21, 18, 4] },
  Menuiserie: { top: [3, 1, 2] },
  Peintre: { top: [1, 2, 3] },
  'Quality control': { top: [5, 6, 4], outside: [1] },
  Soudeur: { top: [1, 4, 3] },
};

const SEATS_SUFFIX = /\s*-\s*(\d+)\s*p\s*$/i;
const FOLDER_RANK = Object.keys(FOLDERS);

/* Facets for a folder, or null when it is not a gallery album. */
function facetsFor(name) {
  const base = name.replace(SEATS_SUFFIX, '');
  const known = FOLDERS[name] || FOLDERS[base];
  const f = known ? Object.assign({ rank: FOLDER_RANK.indexOf(FOLDERS[name] ? name : base) }, known)
                  : crafterFolder(name);
  if (!f) return null;
  const seats = name.match(SEATS_SUFFIX);
  if (seats && !f.seats) f.seats = parseInt(seats[1], 10);
  return f;
}

/* Cover + peeking photos first, then the other interiors, exteriors last. */
function orderPhotos(name, nums) {
  const cur = CURATION[name] || {};
  const top = (cur.top || []).filter(n => nums.includes(n));
  const outside = new Set(cur.outside || []);
  const rest = nums.filter(n => !top.includes(n));
  return top.concat(rest.filter(n => !outside.has(n)), rest.filter(n => outside.has(n)));
}

const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const albums = [];
const problems = [];

function walk(dir) {
  const items = fs.readdirSync(dir).sort();
  const name = path.basename(dir);
  const nums = items.map(f => (f.match(/^(\d+)-600\.webp$/) || [])[1]).filter(Boolean)
    .map(Number).sort((a, b) => a - b);

  if (nums.length) {
    const f = facetsFor(name);
    if (!f) {
      problems.push(`unmapped folder (not in the gallery): ${path.relative(OPT_DIR, dir)}`);
    } else {
      nums.forEach(n => {
        if (!fs.existsSync(path.join(dir, n + '-1400.webp'))) problems.push(`missing ${name}/${n}-1400.webp`);
      });
      const album = {
        id: slug(name),
        title: f.title,
        dir: path.relative(ROOT, dir).split(path.sep).join('/'),
        photos: orderPhotos(name, nums),
      };
      if (f.brand) album.brand = f.brand;
      if (f.color) album.color = f.color;
      if (f.seats) album.seats = f.seats;
      album.cats = f.usage || [];
      album.rank = f.rank;
      albums.push(album);
    }
  }
  items.filter(f => fs.statSync(path.join(dir, f)).isDirectory())
    .forEach(d => walk(path.join(dir, d)));
}

for (const top of fs.readdirSync(OPT_DIR).sort()) {
  if (SKIP.has(top)) continue;
  if (fs.statSync(path.join(OPT_DIR, top)).isDirectory()) walk(path.join(OPT_DIR, top));
}

/* Brands in BRANDS order, brandless (atelier) last; within a brand, FOLDERS order. */
const B_ORDER = Object.keys(BRANDS);
const brandRank = a => (a.brand ? B_ORDER.indexOf(a.brand) : 99);
albums.sort((a, b) => brandRank(a) - brandRank(b) || a.rank - b.rank);
albums.forEach(a => { delete a.rank; });

const ids = new Set();
albums.forEach(a => { if (ids.has(a.id)) problems.push(`duplicate album id ${a.id}`); ids.add(a.id); });

const payload = { brands: BRANDS, categories: CATEGORIES, colors: COLORS, albums };
const js = '/* Auto-generated by scripts/generate-gallery-data.js — do not hand-edit. */\n' +
  'const GALLERY = ' + JSON.stringify(payload, null, 1) + ';\n';
fs.writeFileSync(OUT_FILE, js, 'utf8');

/* ── Report, so the tagging and covers can be reviewed ── */
const photos = albums.reduce((n, a) => n + a.photos.length, 0);
console.log(`${albums.length} albums, ${photos} photos -> ${path.relative(ROOT, OUT_FILE)}\n`);
for (const a of albums) {
  console.log('  %s %s %s %s cover=%s',
    (a.brand || 'atelier').padEnd(10), a.title.padEnd(30), String(a.seats || '-').padEnd(3),
    a.cats.join(',').padEnd(18), a.photos[0]);
}
if (problems.length) {
  console.log('\nproblems:\n  ' + problems.join('\n  '));
  process.exitCode = 1;
}
