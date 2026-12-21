import { gameReturn } from "./game-route";

/**
 * Only the Contact, game and login Gacha detail and LINE link routes may override the default login destination.
 * LINE連携の画面（/mypage/line）は、完全一致だけを許可する（クエリ付き・前方一致は許可しない）。
 */
export const lineLinkLoginReturn = "/mypage/line";

export function contactLoginReturn(value: string | readonly string[] | undefined): string {
  if (typeof value !== "string" || /[\\#\x00-\x20\x7f]/.test(value)) return "/mypage";
  if (/^\/login-gachas\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return value;
  if (gameReturn(value)) return value;
  if (value === lineLinkLoginReturn) return value;
  return value === "/contact" || value.startsWith("/contact?") ? value : "/mypage";
}
