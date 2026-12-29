// About, Services and Contact pages.
import { chrome, fetchStyles, reveal } from './site.js';
import { serviceCards, fillSlots } from './services.js';

const page = location.pathname.split('/').pop().replace('.html', '');
chrome(page);

(async () => {
  const styles = await fetchStyles(100).catch(() => []);
  fillSlots(styles);
  serviceCards(document.getElementById('services'), styles);
  reveal(document);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
