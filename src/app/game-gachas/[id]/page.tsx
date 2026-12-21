import { GameHost } from "@/components/catalog/game-host";
import { PageContainer } from "@/components/layout/page-container";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageContainer className="gacha-detail-page" size="narrow">
    <GameHost id={id} key={id} />
  </PageContainer>;
}
