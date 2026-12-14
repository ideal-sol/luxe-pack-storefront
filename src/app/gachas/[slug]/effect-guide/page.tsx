import type { Metadata } from "next";
import { EffectGuide } from "@/components/catalog/effect-guide";
import { PageTitle } from "@/components/common/page-title";
import { PageContainer } from "@/components/layout/page-container";

export const metadata: Metadata = { title: "演出早見表" };

export default async function GachaEffectGuidePage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly slug: string }>;
  readonly searchParams?: Promise<{ readonly series?: string | readonly string[] }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  return (
    <PageContainer className="route-page effect-guide-page">
      <PageTitle title="演出早見表" />
      <EffectGuide seriesKey={typeof query?.series === "string" ? query.series : undefined} slug={slug} />
    </PageContainer>
  );
}
