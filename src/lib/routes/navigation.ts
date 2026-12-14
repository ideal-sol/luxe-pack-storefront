export type NavigationIcon =
  | "home"
  | "pack"
  | "points"
  | "notice"
  | "prize"
  | "account";

export interface NavigationItem {
  readonly href: string;
  readonly icon: NavigationIcon;
  readonly label: string;
}

export const primaryNavigation = [
  { href: "/gachas", icon: "pack", label: "オリパ" },
  { href: "/points", icon: "points", label: "コイン" },
  { href: "/notices", icon: "notice", label: "お知らせ" },
] as const satisfies readonly NavigationItem[];

/** 獲得景品の一覧。下部のタブと PC ヘッダーから直接開く。 */
export const prizeInventoryRoute = "/mypage/prizes";

/**
 * PCヘッダーのメニュー（デザイン最終版 2026-11-13）。
 * requiresAuth の項目はログイン中だけ出す。
 */
export const headerNavigation = [
  { href: "/gachas", label: "オリパ", requiresAuth: false },
  { href: "/points", label: "コインを購入する", requiresAuth: false },
  { href: prizeInventoryRoute, label: "獲得景品", requiresAuth: true },
  { href: "/notices", label: "お知らせ", requiresAuth: false },
  { href: "/mypage", label: "マイページ", requiresAuth: true },
] as const;

/** 下部のタブ（スマートフォン）。コインはヘッダーの残高から開くため、ここには置かない。 */
export const mobileNavigation = [
  { href: "/", icon: "home", label: "ホーム" },
  { href: "/gachas", icon: "pack", label: "オリパ" },
  { href: prizeInventoryRoute, icon: "prize", label: "獲得景品" },
  { href: "/notices", icon: "notice", label: "お知らせ" },
  { href: "/mypage", icon: "account", label: "マイページ" },
] as const satisfies readonly NavigationItem[];

/**
 * メニューの中で、いまのページに当たる項目を1つだけ返す。
 * /mypage と /mypage/prizes のように入れ子になる項目があるため、いちばん長く一致したものを選ぶ。
 */
export function currentNavigationHref(pathname: string, hrefs: readonly string[]): string | undefined {
  let current: string | undefined;
  for (const href of hrefs) {
    const matches = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (current === undefined || href.length > current.length)) current = href;
  }
  return current;
}

export const smsVerificationRoute = "/mypage/sms-verification";
/** 退会（アカウントの削除）。退会機能 仕様書 v1.4。SMS 認証の有無にかかわらず開ける。 */
export const accountClosureRoute = "/mypage/account-closure";

export function requiresSmsVerification(pathname: string): boolean {
  if ([smsVerificationRoute, accountClosureRoute, "/mypage/email", "/mypage/password", "/mypage/line", "/points/purchase/thanks"].includes(pathname)) return false;
  return pathname === "/mypage" || pathname.startsWith("/mypage/") ||
    pathname.startsWith("/draws/") || pathname.startsWith("/login-gachas/") ||
    pathname.startsWith("/points/purchase/");
}
export const lineAccountRoute = "/mypage/line";
/** LINE連携の失敗の案内。Platform のコールバックが、別のブラウザへ戻ってきたお客様をここへ移す。 */
export const lineLinkRetryRoute = "/line-link/retry";
/** 案内からのログイン。ログイン後は LINE連携の画面へ戻る（戻り先は contactLoginReturn の許可のとおり）。 */
export const lineLinkLoginRoute = `/login?returnTo=${encodeURIComponent(lineAccountRoute)}`;
/** 会員ランク（マイページ内の1ページ。デザイン 01_マイページ_会員ランク.html）。 */
export const memberRankRoute = "/mypage/member-rank";
/** 完成済みサポートサイトの会員ランク説明。 */
export const memberRankGuideRoute = "https://support.ori-poke.com/member-rank/";

export const accountNavigation = [
  { href: "/mypage", label: "マイページ" },
  { href: "/mypage/purchases", label: "購入履歴" },
  { href: "/mypage/points", label: "コイン履歴" },
  { href: "/mypage/draws", label: "オリパ履歴" },
  { href: "/mypage/prizes", label: "獲得景品" },
  { href: "/mypage/address", label: "お届け先登録" },
  { href: smsVerificationRoute, label: "SMS認証" },
  { href: "/mypage/email", label: "メールアドレス変更" },
  { href: "/mypage/password", label: "パスワード変更" },
  { href: lineAccountRoute, label: "LINE連携" },
  { href: memberRankRoute, label: "会員ランク" },
] as const;

export function drawResultRoute(drawRequestId: string) {
  return `/draws/${encodeURIComponent(drawRequestId)}/result`;
}

export function gachaDetailRoute(slug: string) {
  return `/gachas/${encodeURIComponent(slug)}`;
}

export function gachaPrizeRateRoute(slug: string) {
  return `${gachaDetailRoute(slug)}/prize-rate`;
}

/** 演出早見表。series を付けると、そのシリーズを選んだ状態で開く */
export function gachaEffectGuideRoute(slug: string, series?: string) {
  return `${gachaDetailRoute(slug)}/effect-guide${series ? `?series=${encodeURIComponent(series)}` : ""}`;
}

export function pointPurchaseDetailRoute(productId: string) {
  return `/points/purchase/${encodeURIComponent(productId)}`;
}

export function pointPurchaseCardRegistrationReturnRoute(productId: string, registrationId: string) {
  return `${pointPurchaseDetailRoute(productId)}?card_registration_id=${encodeURIComponent(registrationId)}`;
}

export function paymentHistoryDetailRoute(paymentId: string) {
  return `/mypage/purchases/${encodeURIComponent(paymentId)}`;
}

export function staticPageRoute(slug: string) {
  return `/pages/${encodeURIComponent(slug)}`;
}

/** はじめての方へ（ご利用方法とお約束の案内。デザイン 10_はじめての方へ.html）。 */
export const beginnersRoute = "/beginners";

export const informationNavigation = [
  { href: "/pages/guide", label: "ご利用ガイド" },
  { href: "/pages/terms", label: "利用規約" },
  { href: "/pages/privacy", label: "プライバシーポリシー" },
] as const;

/** マイページの「会員情報」の欄（お届け先・SMS認証・メールアドレス・パスワード・LINE連携・退会）の位置。 */
export const myPageAccountSectionId = "mypage-account";

/**
 * マイページの上部のメニュー（デザイン 10_マイページ）。
 * 購入履歴・コイン履歴・オリパ履歴の入口は出さない（画面そのものは残している）。
 */
export const myPageMainNavigation = [
  { href: prizeInventoryRoute, label: "獲得景品" },
  { href: prizeInventoryRoute, label: "発送を依頼する" },
  { href: memberRankRoute, label: "会員ランクについて" },
  { href: `#${myPageAccountSectionId}`, label: "会員情報" },
] as const;

export const myPageAccountNavigation = [
  { ...accountNavigation[5], description: "景品のお届け先を登録・変更する" },
  { ...accountNavigation[6], description: "電話番号をSMSで認証・変更する" },
  { ...accountNavigation[7], description: "ログインに使用するメールアドレスを変更する" },
  { ...accountNavigation[8], description: "ログインに使用するパスワードを変更する" },
  { ...accountNavigation[9], description: "LINE連携・友だち追加・特典を確認する" },
] as const;

export function createMyPageSupportNavigation(contactHref?: string) {
  return [
    ...(contactHref
      ? [{ href: contactHref, label: "お問い合わせ", description: "商品やサービスについて問い合わせる" }]
      : []),
    { ...primaryNavigation[2], description: `${process.env.NEXT_PUBLIC_APP_NAME?.trim() || "OripaZ"}からのお知らせ` },
    { ...informationNavigation[0], description: "サイトの利用方法" },
    { ...informationNavigation[1], description: "サービスの利用条件" },
    { ...informationNavigation[2], description: "個人情報の取り扱い" },
  ] as const;
}

export const publicRoutes = [
  "/",
  "/gachas",
  "/gachas/[slug]",
  "/gachas/[slug]/prize-rate",
  "/draws/[drawRequestId]/result",
  "/login",
  "/register",
  "/password-reset",
  "/password-reset/confirm",
  "/email-change/verify",
  "/verify-email",
  "/verify-email/error",
  "/verify-email/[userId]/[hash]",
  "/points",
  "/points/purchase/[productId]",
  "/notices",
  "/notices/[noticeId]",
  "/pages/[slug]",
  "/contact",
  "/beginners",
  "/line-link/retry",
  "/mypage",
  "/mypage/purchases",
  "/mypage/purchases/[paymentId]",
  "/mypage/points",
  "/mypage/draws",
  "/mypage/prizes",
  "/mypage/address",
  "/mypage/email",
  "/mypage/password",
  "/mypage/sms-verification",
  "/mypage/line",
  "/mypage/account-closure",
  "/mypage/member-rank",
] as const;
