// About, Services and Contact pages.
import { chrome, fetchStyles, reveal, sb, CONFIG } from './site.js';
import { sitePhotos } from './spots.js';
import { serviceCards, fillSlots } from './services.js';

const page = location.pathname.split('/').pop().replace('.html', '');
chrome(page);

(async () => {
  const [styles, photos] = await Promise.all([fetchStyles(100).catch(() => []), sitePhotos(sb, CONFIG).catch(() => ({}))]);
  fillSlots(styles, photos);
  serviceCards(document.getElementById('services'), styles, photos);
  reveal(document);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
