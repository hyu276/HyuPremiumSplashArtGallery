import { artworkPath, artworkPreview, getCatalogue, siteUrl, slug } from '@/lib/catalogue';
import { sortChampionItemsByHighlight } from '@/lib/champion-seo';
import { getSeoOverrides } from '@/lib/seo';

const XML_ENTITIES: Record<string, string> = {
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;',
  '"': '&quot;',
  "'": '&apos;'
};
const xml = (value: string) => String(value).replace(/[<>&"']/g, (ch) => XML_ENTITIES[ch] || ch);

export async function GET() {
  const [{ items, categories }, overrides] = await Promise.all([getCatalogue(), getSeoOverrides()]);
  const map = new Map(overrides.map((x) => [x.path.replace(/\/+$/, '') || '/', x]));

  const itemsByCategory = new Map<string, typeof items>();
  for (const item of items) {
    const group = itemsByCategory.get(item.category);
    if (group) group.push(item);
    else itemsByCategory.set(item.category, [item]);
  }

  const championEntries = categories
    .map((category) => {
      const champItems = itemsByCategory.get(category) || [];
      if (!champItems.length) return '';
      const path = `/champions/${slug(category)}`;
      const override = map.get(path);
      if (override?.include_in_sitemap === false) return '';
      const loc = override?.canonical_url || `${siteUrl}${path}`;
      const highlighted = sortChampionItemsByHighlight(champItems);
      const imageTags = highlighted
        .map((item) => {
          const image = artworkPreview(item, 1600);
          const title = `${category} Fanart - ${item.name} (${item.rank})`;
          const caption = `Tranh vẽ ${category} ${item.name} fanart, splash art và skin sáng tạo fanmade Liên Quân Mobile`;
          return `<image:image><image:loc>${xml(image)}</image:loc><image:title>${xml(title)}</image:title><image:caption>${xml(caption)}</image:caption></image:image>`;
        })
        .join('');
      return `\n<url><loc>${xml(loc)}</loc>${imageTags}</url>`;
    })
    .join('');

  const artworkEntries = items
    .map((item) => {
      const path = artworkPath(item);
      const override = map.get(path);
      if (override?.include_in_sitemap === false) return '';
      const loc = override?.canonical_url || `${siteUrl}${path}`;
      const image = artworkPreview(item, 1600);
      const title = override?.title || `${item.category} ${item.name} Fanart`;
      const caption =
        override?.image_alt ||
        `Tranh vẽ ${item.name} - ${item.category} fanart, splash art skin fanmade hạng ${item.rank}`;
      return `\n<url><loc>${xml(loc)}</loc><image:image><image:loc>${xml(image)}</image:loc><image:title>${xml(title)}</image:title><image:caption>${xml(caption)}</image:caption></image:image></url>`;
    })
    .join('');

  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${championEntries}${artworkEntries}\n</urlset>`;

  return new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600'
    }
  });
}
