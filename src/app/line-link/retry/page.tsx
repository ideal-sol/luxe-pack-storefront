import { LineLinkRetry } from "@/components/account/line-link-retry";
import { PageTitle } from "@/components/common/page-title";
import { PageContainer } from "@/components/layout/page-container";

export const metadata = {
  referrer: "no-referrer" as const,
  robots: { index: false, follow: false },
  title: "LINE連携を完了できませんでした",
};

/**
 * LINE連携の失敗の案内（改修指示 v1.1 §4.2）。
 * LINE の認証のあと、連携を始めた画面とは別のブラウザへ戻ってきたお客様を、Platform がここへ移す。
 * URL のクエリは読まない。何が付いていても、表示は同じ。
 */
export default function LineLinkRetryPage() {
  return (
    <PageContainer className="route-page auth-page" size="narrow">
      <PageTitle title="LINE連携を完了できませんでした" />
      <LineLinkRetry />
    </PageContainer>
  );
}
