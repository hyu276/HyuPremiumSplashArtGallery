import type { Metadata } from 'next';
import Link from 'next/link';
import CatalogueFreshnessGuard from '@/components/CatalogueFreshnessGuard';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import TaxonomyGalleryClient from '@/components/TaxonomyGalleryClient';
import { artworkTaxonomyGroups, getCatalogue, siteUrl } from '@/lib/catalogue';
import '../taxonomy-redesign.css';
import { metadataForPath } from '@/lib/seo';

export const revalidate=300;

export async function generateMetadata():Promise<Metadata>{
  return metadataForPath('/skinlines',{
    title:'Trang phục theo bộ - Fanart & Skin Sáng Tạo',
    description:'Khám phá tranh vẽ fanart, splash art và skin sáng tạo Hyu Premium theo từng bộ trang phục.',
    alternates:{canonical:`${siteUrl}/skinlines`},
    openGraph:{title:'Trang phục theo bộ - Hyu Premium',description:'Khám phá splash art Hyu Premium theo từng bộ trang phục.',url:`${siteUrl}/skinlines`,type:'website',locale:'vi_VN'}
  });
}

export default async function SkinlinesPage(){
  const catalogue=await getCatalogue();
  const groups=artworkTaxonomyGroups(catalogue.items,'skinlines',catalogue.taxonomyRepresentatives.skinlines);
  const groupedItems=groups.flatMap(group=>group.items);
  const totalArtworks=new Set(groupedItems.map(item=>item.id)).size;
  const totalChampions=new Set(groupedItems.map(item=>item.category)).size;

  return <>
    <SiteHeader/>
    <CatalogueFreshnessGuard revision={catalogue.revision}/>
    <main className="tax-page">
      <section className="tax-hero">
        <div className="tax-hero-main">
          <p className="tax-kicker"><i aria-hidden="true"/> Hyu Premium / Skinline catalogue</p>
          <h1>Trang phục<br/><em>theo bộ.</em></h1>
          <p className="tax-hero-desc">Khám phá từng bộ trang phục fanart và skin sáng tạo qua lưới trưng bày 16:9, tìm kiếm tức thì và trình xem độ phân giải cao.</p>
        </div>
        <div className="tax-hero-aside">
          <div className="tax-stats" aria-label="Thống kê bộ trang phục">
            <div className="tax-stat"><span>Bộ trang phục</span><strong>{groups.length}</strong></div>
            <div className="tax-stat"><span>Tác phẩm</span><strong>{totalArtworks}</strong></div>
            <div className="tax-stat"><span>Tướng góp mặt</span><strong>{totalChampions}</strong></div>
          </div>
          <Link className="tax-sibling-link" href="/universes">Xem theo Dòng trang phục đa vũ trụ →</Link>
        </div>
      </section>

      <TaxonomyGalleryClient mode="skinlines" groups={groups}/>

      <section className="tax-closing">
        <div>
          <p className="tax-closing-eyebrow">Hyu Premium / SKINLINES</p>
          <h2>Mỗi bộ sưu tập mang<br/>một dấu ấn <em>riêng.</em></h2>
        </div>
        <div className="tax-closing-aside">
          <p>Duyệt theo từng bộ trang phục để xem các tướng đồng chủ đề, hoặc mở toàn bộ kho lưu trữ để lọc theo hạng skin và nghệ sĩ.</p>
          <Link className="tax-closing-cta" href="/character">Mở toàn bộ thư viện →</Link>
        </div>
      </section>
    </main>
    <SiteFooter/>
  </>;
}
