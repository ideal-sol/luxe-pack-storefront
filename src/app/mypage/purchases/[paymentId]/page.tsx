import { PageContainer } from "@/components/layout/page-container";
import { PaymentClientProvider } from "@/components/payment/payment-client-provider";
import { PaymentHistoryDetail } from "@/components/payment/payment-history-detail";

export default async function PurchaseDetailPage({ params }: { readonly params: Promise<{ readonly paymentId: string }> }) {
  const { paymentId } = await params;
  return (
    <PageContainer className="route-page payment-history-detail-page" size="narrow">
      <PaymentClientProvider><PaymentHistoryDetail paymentId={paymentId} /></PaymentClientProvider>
    </PageContainer>
  );
}
