import type { MetadataRoute } from 'next';
import { BLOG_POSTS } from '@/lib/blog';
import { artworkPath, artworkPreview, getCatalogue, siteUrl, slug } from '@/lib/catalogue';
import { latestChampionDate, sortChampionItemsByHighlight } from '@/lib/champion-seo';
import { getSeoOverrides } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ items, categories }, overrides] = await Promise.all([getCatalogue(), getSeoOverrides()]);
  const now = new Date();
  const map = new Map(overrides.map((x) => [x.path.replace(/\/+$/, '') || '/', x]));
  const include = (path: string) => map.get(path)?.include_in_sitemap !== false;
  const rows: MetadataRoute.Sitemap = [];

  const core = [
    ['/homepage', 'daily', 1],
    ['/champions', 'daily', 0.95],
    ['/character', 'daily', 0.9],
    ['/artworks', 'daily', 0.85],
    ['/skinlines', 'weekly', 0.75],
    ['/universes', 'weekly', 0.75],
    ['/news', 'weekly', 0.65],
    ['/blog', 'weekly', 0.65],
    ['/about', 'monthly', 0.55]
  ] as const;

  for (const [path, changeFrequency, priority] of core) {
    if (include(path)) {
      rows.push({ url: `${siteUrl}${path}`, lastModified: now, changeFrequency, priority });
    }
  }

  for (const post of BLOG_POSTS) {
    const blogPath = `/blog/${post.slug}`;
    if (include(blogPath)) {
      rows.push({
        url: `${siteUrl}${blogPath}`,
        lastModified: new Date(post.updatedAt),
        changeFrequency: 'monthly',
        priority: 0.7
      });
    }
  }

  const itemsByCategory = new Map<string, typeof items>();
  for (const item of items) {
    const group = itemsByCategory.get(item.category);
    if (group) group.push(item);
    else itemsByCategory.set(item.category, [item]);
  }

  for (const category of categories) {
    const champItems = itemsByCategory.get(category) || [];
    if (!champItems.length) continue;
    const champSlug = slug(category);
    const championPath = `/champions/${champSlug}`;
    const championOverride = map.get(championPath);
    if (include(championPath)) {
      const highlighted = sortChampionItemsByHighlight(champItems).slice(0, 15);
      rows.push({
        url: championOverride?.canonical_url || `${siteUrl}${championPath}`,
        lastModified: latestChampionDate(champItems),
        changeFrequency: 'daily',
        priority: 0.9,
        images: highlighted.map((item) => artworkPreview(item, 1600))
      });
    }

    const characterPath = `/character/${champSlug}`;
    if (include(characterPath)) {
      rows.push({
        url: `${siteUrl}${characterPath}`,
        lastModified: latestChampionDate(champItems),
        changeFrequency: 'daily',
        priority: 0.8
      });
    }
  }

  for (const item of items) {
    const path = artworkPath(item);
    const override = map.get(path);
    if (include(path)) {
      rows.push({
        url: override?.canonical_url || `${siteUrl}${path}`,
        lastModified: item.updatedAt ? new Date(item.updatedAt) : now,
        changeFrequency: 'weekly',
        priority: 0.85,
        images: [override?.og_image || artworkPreview(item, 1600)]
      });
    }
  }

  return rows;
}
