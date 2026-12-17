import { SessionBoundContent } from "@/components/auth/member-access";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import { DrawResultView } from "@/components/draw/draw-result";
import { PrizeClientProvider } from "@/components/prizes/prize-client-provider";
import { PageContainer } from "@/components/layout/page-container";

export default async function DrawResultPage({
  params,
}: {
  readonly params: Promise<{ readonly drawRequestId: string }>;
}) {
  const { drawRequestId } = await params;
  return (
    <PageContainer className="draw-result-page">
      <DrawClientProvider>
        <PrizeClientProvider>
          <SessionBoundContent><DrawResultView drawRequestId={drawRequestId} /></SessionBoundContent>
        </PrizeClientProvider>
      </DrawClientProvider>
    </PageContainer>
  );
}
