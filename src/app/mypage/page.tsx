import { MyPageTop } from "@/components/account/my-page-top";
import { PageTitle } from "@/components/common/page-title";
import { PageContainer } from "@/components/layout/page-container";

export default async function MyPage({
  searchParams,
}: {
  readonly searchParams?: Promise<{ readonly "account-updated"?: string | readonly string[] }>;
}) {
  const query = await searchParams;
  const accountUpdated = query?.["account-updated"] === "email" || query?.["account-updated"] === "password"
    ? query["account-updated"]
    : undefined;
  const contactHref = process.env.APP_CONTACT?.trim() || undefined;
  return (
    <PageContainer className="route-page mypage-page" size="narrow">
      <PageTitle title="マイページ" />
      <MyPageTop {...(accountUpdated ? { accountUpdated } : {})} {...(contactHref ? { contactHref } : {})} />
    </PageContainer>
  );
}
