/* Build the two home-page sections that come from the photo library, in index.html.

   "En images": one slide per everyday transport-touristique build, listed in SLIDES.
   The stage shows the album's cover (always a cabin shot), the rail a 200px square of
   it, and the photo links to the gallery filtered to that model: same type de
   transport, brand, seats and colour.

   "Nos gammes": a tab per brand and, under it, a card per type de transport and seat
   count, each linking to the gallery filtered the same way.

   Rewrites what sits between the showcase:rail and gammes markers, plus the first
   slide's photo, caption, link and the slide count; the rest of the page is left
   alone. Rail thumbnails go to assets/images/showcase/thumbs.

   Run after generate-gallery-data.js: node scripts/generate-home.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const INDEX = path.join(ROOT, 'index.html');
const THUMB_DIR = path.join(ROOT, 'assets', 'images', 'showcase', 'thumbs');

/* The slider: the workshop's standard tourism builds, the colour ranges first.
   Album ids from js/gallery-data.js. */
const SLIDES = [
  'sprinter-luxe-noir', 'sprinter-luxe-bordo', 'sprinter-luxe-gris', 'sprinter-luxe-tabacco',
  'sprinter-premium',
  'crafter-2026-noir', 'crafter-2026-marron', 'crafter-2026-rouge',
  'crafter-modele-15', 'crafter-modele-8', 'crafter-modele-1', 'crafter-modele-20',
  'master-modele-2', 'minibus-iveco', 'minibus-jac',
];

/* One line under each brand tab. */
const BLURB = {
  mercedes: 'Sprinter et Vito aménagés sur mesure : la gamme Luxe en quatre coloris, navettes de personnel, VIP et VIP spécial.',
  volkswagen: 'Crafter de 11 à 20 places : la nouvelle gamme 2026 et plus de quinze modèles livrés, jusqu\'au semi-VIP.',
  renault: 'Master pour le transport touristique, de personnel et scolaire, de 17 à 26 places.',
  fiat: 'Ducato de 14 et 15 places pour le transport de personnel, et en version PMR accessible en fauteuil roulant.',
  iveco: 'Minibus Iveco grand tourisme : 32 places, plus guide et chauffeur.',
  man: 'Autocars MAN TGL de 40 et 45 places, et MAN TGE rallongé pour le transport scolaire.',
  jac: 'Minibus JAC de 10 places, aménagé pour le transport touristique.',
};

const ARROW = '<svg class="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 8h14M9 2l6 6-6 6"/></svg>';

function loadGallery() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'gallery-data.js'), 'utf8') + '\nthis.GALLERY = GALLERY;', ctx);
  return ctx.GALLERY;
}
const G = loadGallery();
const C_ORDER = Object.keys(G.categories);
const problems = [];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const photo = (a, ph, size) => `${G.root}${a.dirs[ph[0]]}/${ph[1]}-${size}.webp`;
const cover = (a, size) => photo(a, a.photos[0], size);
const coverHeight = (a, w) => Math.round(w / a.ratio[a.photos[0][0]]);

/* The gallery's own filter parameters, in its row order: type, brand, seats, colour. */
function galleryHref({ cat, brand, seats, color }) {
  const q = [['u', cat], ['v', brand], ['p', seats], ['c', color]]
    .filter(([, v]) => v != null).map(([k, v]) => `${k}=${v}`);
  return 'gallery.html' + (q.length ? '?' + q.join('&') : '');
}

function replaceOnce(html, re, by, what) {
  if (!re.test(html)) throw new Error(`index.html: could not find ${what}`);
  return html.replace(re, by);
}

/* ── En images ── */
const slides = SLIDES.map((id, i) => {
  const a = G.albums.find(x => x.id === id);
  if (!a) throw new Error(`SLIDES: no album "${id}" in js/gallery-data.js`);
  if (a.cat !== 'tourisme') problems.push(`slide ${id} is not transport touristique`);
  return {
    n: String(i + 1).padStart(2, '0'),
    cap: a.title + (a.seats ? ` · ${a.seats} places` : ''),
    stage: cover(a, 1400),
    thumbSrc: path.join(ROOT, cover(a, 600)),
    href: galleryHref(a),
  };
});

const rail = slides.map((s, i) => {
  const first = i === 0;
  return `          <button type="button" class="shx-thumb${first ? ' is-current' : ''}" role="tab" aria-selected="${first}" tabindex="${first ? 0 : -1}"\n` +
    `                  data-i="${i}" data-src="${esc(s.stage)}"\n` +
    `                  data-href="${esc(s.href)}"\n` +
    `                  data-cap="${esc(s.cap)}" aria-label="${esc(s.cap)}">\n` +
    `            <img src="assets/images/showcase/thumbs/${s.n}.webp" alt="" loading="lazy" width="200" height="200">\n` +
    `          </button>`;
}).join('\n');

/* ── Nos gammes ── */
const brands = Object.keys(G.brands).filter(b => G.albums.some(a => a.brand === b));

function groupsOf(brand) {
  const groups = [];
  for (const a of G.albums.filter(x => x.brand === brand)) {
    let g = groups.find(x => x.cat === a.cat && x.seats === a.seats);
    if (!g) groups.push(g = { cat: a.cat, brand, seats: a.seats, albums: [] });
    g.albums.push(a);
  }
  /* Type order, then the biggest line first, then fewer seats first. */
  groups.sort((x, y) => C_ORDER.indexOf(x.cat) - C_ORDER.indexOf(y.cat) ||
    y.albums.length - x.albums.length || (x.seats || 0) - (y.seats || 0));
  /* A card without a seat count links to its type and brand only, which would also
     show the albums of a sibling card that has one. */
  groups.filter(g => !g.seats && groups.some(o => o !== g && o.cat === g.cat))
    .forEach(g => problems.push(`${brand} ${g.cat}: albums without a seat count share the type with others`));
  return groups;
}

function card(g) {
  const a = g.albums[0];
  const n = g.albums.length;
  const type = G.categories[g.cat].label;
  const label = `${G.brands[g.brand]} — ${type}${g.seats ? `, ${g.seats} places` : ''} : ` +
    (n > 1 ? `voir les ${n} aménagements` : 'voir l\'aménagement') + ' dans la galerie';
  return `        <a class="gamme-card" href="${esc(galleryHref(g))}" aria-label="${esc(label)}">\n` +
    `          <span class="gamme-card-media">` +
    `<img src="${esc(cover(a, 600))}" alt="" loading="lazy" width="600" height="${coverHeight(a, 600)}">` +
    (g.seats ? `<span class="gamme-card-seats">${g.seats} places</span>` : '') + `</span>\n` +
    `          <span class="gamme-card-body"><span class="gamme-card-name">${esc(type)}</span>` +
    `<span class="gamme-card-sub">${n} aménagement${n > 1 ? 's' : ''}</span></span>\n` +
    `        </a>`;
}

const tabs = brands.map((b, i) =>
  `      <button class="gamme-tab${i ? '' : ' active'}" role="tab" aria-selected="${!i}" aria-controls="gpanel-${b}" id="gtab-${b}"${i ? ' tabindex="-1"' : ''}>${esc(G.brands[b])}</button>`);

const panels = brands.map((b, i) => {
  if (!BLURB[b]) problems.push(`no BLURB for brand ${b}`);
  const total = G.albums.filter(a => a.brand === b).length;
  return `    <div class="gamme-panel${i ? '' : ' active'}" id="gpanel-${b}" role="tabpanel" aria-labelledby="gtab-${b}">\n` +
    (BLURB[b] ? `      <p class="text-brand-mist text-sm mb-5">${esc(BLURB[b])}</p>\n` : '') +
    `      <div class="gamme-row">\n${groupsOf(b).map(card).join('\n')}\n      </div>\n` +
    `      <a class="gamme-all" href="${esc(galleryHref({ brand: b }))}">Toutes les réalisations ${esc(G.brands[b])} (${total})${ARROW}</a>\n` +
    `    </div>`;
});

const gammes = `    <div data-reveal class="gamme-tabs mb-8" role="tablist" aria-label="Marques">\n${tabs.join('\n')}\n    </div>\n\n` +
  panels.join('\n\n');

async function run() {
  fs.mkdirSync(THUMB_DIR, { recursive: true });
  for (const s of slides) {
    await sharp(s.thumbSrc)
      .resize({ width: 200, height: 200, fit: 'cover', position: 'centre' })
      .webp({ quality: 72, effort: 5 })
      .toFile(path.join(THUMB_DIR, `${s.n}.webp`));
  }
  /* Drop thumbnails left over from a longer slider. */
  for (const f of fs.readdirSync(THUMB_DIR)) {
    const m = f.match(/^(\d+)\.webp$/);
    if (m && parseInt(m[1], 10) > slides.length) fs.unlinkSync(path.join(THUMB_DIR, f));
  }

  const first = slides[0];
  let html = fs.readFileSync(INDEX, 'utf8');
  html = replaceOnce(html,
    /(<!-- showcase:rail[^>]*-->)[\s\S]*?(\n\s*<!-- \/showcase:rail -->)/,
    (_, open, close) => open + '\n' + rail + close, 'the showcase:rail markers');
  html = replaceOnce(html,
    /(<img class="shx-layer active" id="shx-a" src=")[^"]*("\s*alt=")[^"]*(")/,
    (_, a, b, c) => a + esc(first.stage) + b + esc(first.cap) + c, 'the first stage photo (#shx-a)');
  html = replaceOnce(html,
    /(<a class="shx-link" href=")[^"]*(" aria-label=")[^"]*(")/,
    (_, a, b, c) => a + esc(first.href) + b + esc(`Voir ${first.cap} dans la galerie`) + c, 'the slide link (.shx-link)');
  html = replaceOnce(html,
    /(<p class="shx-cap" id="shx-cap">)[^<]*(<\/p>)/,
    (_, a, b) => a + esc(first.cap) + b, 'the caption (#shx-cap)');
  html = replaceOnce(html,
    /(<span class="shx-count" id="shx-count"[^>]*><b>)\d+(<\/b>&thinsp;\/&thinsp;)\d+(<\/span>)/,
    (_, a, b, c) => a + '01' + b + slides.length + c, 'the slide count (#shx-count)');
  html = replaceOnce(html,
    /(<!-- gammes[^>]*-->)[\s\S]*?(\n\s*<!-- \/gammes -->)/,
    (_, open, close) => open + '\n' + gammes + close, 'the gammes markers');
  fs.writeFileSync(INDEX, html, 'utf8');

  console.log(`${slides.length} slides -> index.html, thumbs in ${path.relative(ROOT, THUMB_DIR)}`);
  slides.forEach(s => console.log(`  ${s.n}  ${s.cap.padEnd(36)} ${s.href}`));
  console.log(`\ngammes: ${brands.length} brands`);
  brands.forEach(b => console.log(`  ${G.brands[b].padEnd(14)} ` +
    groupsOf(b).map(g => `${G.categories[g.cat].short}${g.seats ? ' ' + g.seats + 'p' : ''} (${g.albums.length})`).join(', ')));
  if (problems.length) {
    console.log('\nproblems:\n  ' + [...new Set(problems)].join('\n  '));
    process.exitCode = 1;
  }
}

run().catch(err => { console.error(err); process.exit(1); });
