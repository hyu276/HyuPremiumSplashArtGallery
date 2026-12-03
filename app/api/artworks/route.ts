import { NextResponse } from 'next/server';
import { getCatalogue, queryArchiveArtworks, type ArchiveSortOption } from '@/lib/catalogue';

function parseSort(value: string | null): ArchiveSortOption {
  if (value === 'rank' || value === 'name') return value;
  return 'newest';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const catalogue = await getCatalogue();
  const countOnly = searchParams.get('countOnly') === '1';
  const all = searchParams.get('all') === '1';

  const result = queryArchiveArtworks(catalogue, {
    query: searchParams.get('q') || '',
    category: searchParams.get('category') || 'all',
    rank: searchParams.get('rank') || 'all',
    credit: searchParams.get('credit') || 'all',
    universe: searchParams.get('universe') || 'all',
    vietnameseOnly: searchParams.get('vn') === '1' || searchParams.get('vn') === 'true',
    sort: parseSort(searchParams.get('sort')),
    page: Number(searchParams.get('page') || 1),
    limit: Number(searchParams.get('limit') || 35),
    all: !countOnly && all
  });

  return NextResponse.json(
    {
      total: result.total,
      page: result.page,
      limit: countOnly ? 0 : result.limit,
      hasMore: countOnly ? false : result.hasMore,
      revision: catalogue.revision,
      items: countOnly ? [] : result.items
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'
      }
    }
  );
}
