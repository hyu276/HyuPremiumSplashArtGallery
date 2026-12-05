import type { Metadata } from 'next';
import Link from 'next/link';
import CatalogueFreshnessGuard from '@/components/CatalogueFreshnessGuard';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import TaxonomyGalleryClient from '@/components/TaxonomyGalleryClient';
import { artworkTaxonomyGroups, getCatalogue, siteUrl } from '@/lib/catalogue';
import '../taxonomy-redesign.css';

export const revalidate=300;

export const metadata:Metadata={
  title:'Dòng trang phục - Fanart & Splash Art Đa Vũ Trụ | HYU PREMIUM',
  description:'Khám phá tranh vẽ fanart, splash art và skin sáng tạo HYU PREMIUM theo từng dòng trang phục đa vũ trụ.',
  alternates:{canonical:`${siteUrl}/universes`},
  openGraph:{title:'Dòng trang phục - HYU PREMIUM',description:'Khám phá splash art HYU PREMIUM theo từng dòng trang phục.',url:`${siteUrl}/universes`,type:'website',locale:'vi_VN'}
};

export default async function UniversesPage(){
  const catalogue=await getCatalogue();
  const groups=artworkTaxonomyGroups(catalogue.items,'universes',catalogue.taxonomyRepresentatives.universes);
  const groupedItems=groups.flatMap(group=>group.items);
  const totalArtworks=new Set(groupedItems.map(item=>item.id)).size;
  const totalSkinlines=new Set(groupedItems.flatMap(item=>item.skinlines)).size;

  return <>
    <SiteHeader/>
    <CatalogueFreshnessGuard revision={catalogue.revision}/>
    <main className="tax-page">
      <section className="tax-hero">
        <div className="tax-hero-main">
          <p className="tax-kicker"><i aria-hidden="true"/> HYU PREMIUM / Universe catalogue</p>
          <h1>Dòng trang phục<br/><em>đa vũ trụ.</em></h1>
          <p className="tax-hero-desc">Khám phá các thế giới và tuyến bối cảnh lớn nơi nhiều bộ trang phục giao thoa — lọc nhanh từng skinline bên trong mỗi vũ trụ.</p>
        </div>
        <div className="tax-hero-aside">
          <div className="tax-stats" aria-label="Thống kê dòng trang phục">
            <div className="tax-stat"><span>Đa vũ trụ</span><strong>{groups.length}</strong></div>
            <div className="tax-stat"><span>Bộ thành viên</span><strong>{totalSkinlines}</strong></div>
            <div className="tax-stat"><span>Tác phẩm</span><strong>{totalArtworks}</strong></div>
          </div>
          <Link className="tax-sibling-link" href="/skinlines">Xem theo Trang phục theo bộ →</Link>
        </div>
      </section>

      <TaxonomyGalleryClient mode="universes" groups={groups}/>

      <section className="tax-closing">
        <div>
          <p className="tax-closing-eyebrow">HYU PREMIUM / UNIVERSES</p>
          <h2>Từ một thế giới lớn<br/>đến từng <em>khoảnh khắc.</em></h2>
        </div>
        <div className="tax-closing-aside">
          <p>Mở từng dòng trang phục để lọc theo từng bộ skin con bên trong, hoặc quay lại thư viện đầy đủ để tìm kiếm theo từng tướng.</p>
          <Link className="tax-closing-cta" href="/character">Mở toàn bộ thư viện →</Link>
        </div>
      </section>
    </main>
    <SiteFooter/>
  </>;
}
