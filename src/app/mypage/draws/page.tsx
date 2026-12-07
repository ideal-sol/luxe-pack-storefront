import { PageTitle } from "@/components/common/page-title";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import { DrawHistoryPage as DrawHistory } from "@/components/draw/draw-history-page";
import { PageContainer } from "@/components/layout/page-container";

export default function DrawHistoryPage() {
  return (
    <PageContainer className="route-page draw-history-page" size="narrow">
      <PageTitle
        description="利用したオリパと抽選の実行内容を確認できます。"
        title="オリパ履歴"
      />
      <DrawClientProvider>
        <DrawHistory />
      </DrawClientProvider>
    </PageContainer>
  );
}
