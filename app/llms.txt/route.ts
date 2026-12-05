import { artworkPath, getCatalogue, siteUrl, slug } from '@/lib/catalogue';
import { getSeoGlobalSettings, getSeoOverrides } from '@/lib/seo';

export async function GET() {
  const [settings, catalogue, overrides] = await Promise.all([
    getSeoGlobalSettings(),
    getCatalogue(),
    getSeoOverrides()
  ]);
  const baseUrl = settings.site_url.replace(/\/$/, '');
  const priority = overrides.filter((x) => x.enabled && x.ai_summary).slice(0, 40);

  const skinCounts = new Map<string, number>();
  for (const item of catalogue.items) {
    skinCounts.set(item.category, (skinCounts.get(item.category) || 0) + 1);
  }
  const activeCategories = catalogue.categories.filter((cat) => (skinCounts.get(cat) || 0) > 0);

  const lines = [
    `# ${settings.site_name}`,
    '',
    settings.llms_summary,
    '',
    '## Primary pages',
    ...settings.llms_key_pages.map((path) => `- ${new URL(path, `${baseUrl}/`).href}`),
    '',
    '## Content model',
    `- ${catalogue.items.length} public gaming splash artworks`,
    `- ${activeCategories.length} character/category fanart pages`,
    '- Champion pages (/champions/<slug>) collect all fanart, splash art, and fanmade skins for each Arena of Valor / Liên Quân Mobile hero.',
    '- Artwork pages expose character/category, skin rank, image credit, optimized 1600px display image and permanent canonical URL.',
    '',
    '## Champion Fanart Pages',
    ...activeCategories.map(
      (category) =>
        `- ${category} Fanart (${skinCounts.get(category) || 0} skins): ${baseUrl}/champions/${slug(category)}`
    ),
    '',
    '## AI-optimized page notes',
    ...(priority.length
      ? priority.map(
          (page) => `- ${new URL(page.path, `${baseUrl}/`).href}: ${page.ai_summary}`
        )
      : ['- No custom AI page notes have been published yet.']),
    '',
    '## Artwork examples',
    ...catalogue.items
      .slice(0, 30)
      .map((item) => `- ${item.category} - ${item.name}: ${siteUrl}${artworkPath(item)}`),
    '',
    '## Sitemaps',
    `- ${baseUrl}/sitemap.xml`,
    `- ${baseUrl}/image-sitemap.xml`
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600'
    }
  });
}
