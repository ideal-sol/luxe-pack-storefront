import { GamePlay } from "@/components/catalog/game-play";
import { PageContainer } from "@/components/layout/page-container";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageContainer className="gacha-detail-page">
    <GamePlay id={id} key={id} />
  </PageContainer>;
}
