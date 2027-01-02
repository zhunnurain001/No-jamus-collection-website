// Videos of our work, shown under the gallery.
import { sb, esc } from './site.js';
import { player } from './video-player.js';

(async () => {
const { data, error } = await sb.from('work_videos').select('title,url').order('created_at', { ascending: false }).limit(24);
if (!error && data?.length) {
  document.getElementById('video-list').innerHTML = data.map((v) => `<article>${player(v.url, v.title)}<h3>${esc(v.title)}</h3></article>`).join('');
  document.getElementById('work-videos').hidden = false;
}
})();
