import type { Metadata } from 'next';
import CatalogueFreshnessGuard from '@/components/CatalogueFreshnessGuard';
import HomepageClient from '@/components/HomepageClient';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { getCatalogue } from '@/lib/catalogue';
import { buildHomePageData } from '@/lib/home-data';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'HYU PREMIUM — Trang chủ Thư viện Splash Art Game',
  description:
    'Khám phá các tác phẩm splash art mới cập nhật, hạng SSS+ Tối thượng, skin Việt Nam tự làm, dòng trang phục, tướng nổi bật và đội ngũ sáng tạo HYU PREMIUM.'
};

export default async function HomepageRoute() {
  const catalogue = await getCatalogue();
  const homeData = buildHomePageData(catalogue);

  return (
    <>
      <SiteHeader />
      <CatalogueFreshnessGuard revision={catalogue.revision} />
      <main>
        <HomepageClient data={homeData} />
      </main>
      <SiteFooter />
    </>
  );
}
