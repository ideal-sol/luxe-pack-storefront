import { SessionBoundContent } from "@/components/auth/member-access";
import { GachaCatalog } from "@/components/catalog/gacha-catalog";
import { PageContainer } from "@/components/layout/page-container";

export default async function GachasPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly category?: string }>;
}) {
  const { category } = await searchParams;
  return (
    <PageContainer className="route-page catalog-page">
      <h1 className="visually-hidden">オリパ一覧</h1>
      <SessionBoundContent><GachaCatalog {...(category ? { initialCategory: category } : {})} key={category ?? "all"} /></SessionBoundContent>
    </PageContainer>
  );
}
