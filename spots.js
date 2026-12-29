// Places on the website where the owner can choose the picture.
// Each one is a file in the public styles bucket: site/<key>.jpg
export const SPOTS = [
  ['hero', 'Home page top picture', 'The big picture behind your slogan.'],
  ['brand1', 'About section, large picture', 'Shown on the home and About pages.'],
  ['brand2', 'About section, small picture', 'Shown on the home and About pages.'],
  ['bridal', 'Bridal wear', 'Service card.'],
  ['beadwork', 'Bead and stone work', 'Service card.'],
  ['northern', 'Northern traditional wear', 'Service card.'],
  ['adire', 'Adire fashion', 'Service card.'],
  ['ankara', 'Ankara and lace outfits', 'Service card.'],
  ['corporate', 'Corporate outfits', 'Service card.'],
  ['children', "Children's clothing", 'Service card.'],
  ['alterations', 'Fashion alterations', 'Service card.'],
  ['training', 'Fashion training', 'Service card.'],
];

export const spotPath = (key) => `site/${key}.jpg`;

// Returns { key: url } for every spot that has a picture. The ?v= makes a changed picture show at once.
export async function sitePhotos(sb, config) {
  const { data, error } = await sb.storage.from(config.BUCKET).list('site', { limit: 100 });
  if (error) throw error;
  const out = {};
  for (const f of data || []) {
    const key = f.name.replace(/\.jpg$/, '');
    if (key === f.name) continue;
    out[key] = `${config.SUPABASE_URL}/storage/v1/object/public/${config.BUCKET}/${spotPath(key)}?v=${encodeURIComponent(f.updated_at || '')}`;
  }
  return out;
}
