/* Where the client's photo library lives, and where its web copies are served from.

   The client files photos as  Type de transport / Marque / Modèle (places, coloris…),
   in "assets/images/new version". Those folder names carry spaces, brackets and "+"
   ("VW Crafter - Broown (17 p + ch)"), which some static hosts mangle in URLs, so the
   served copies keep the same tree with every folder name slugified:

     new version/Transport Touristique (TT)/Mercedes Sprinter/2_MB - Luxe Bordo - 17 p/3.png
     -> assets/opt/realisations/transport-touristique-tt/mercedes-sprinter/2-mb-luxe-bordo-17-p/3-600.webp

   Shared by optimize-media.js (writes the copies) and generate-gallery-data.js (reads them). */
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MASTER_DIR = path.join(ROOT, 'assets', 'images', 'new version');
const OPT_DIR = path.join(ROOT, 'assets', 'opt', 'realisations');
const URL_ROOT = 'assets/opt/realisations/';

const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* "Transport Touristique (TT)/Jac - 10P + c" -> "transport-touristique-tt/jac-10p-c" */
const slugPath = rel => rel.split(/[\\/]+/).filter(Boolean).map(slug).join('/');

module.exports = { ROOT, MASTER_DIR, OPT_DIR, URL_ROOT, slug, slugPath };
