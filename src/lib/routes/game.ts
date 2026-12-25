/** 一覧の「ゲーム」タブ。管理画面のカテゴリのスラッグと同じにする。 */
export const gameCategorySlug = "game";
export const gameListRoute = `/gachas?category=${gameCategorySlug}`;

export function gameRoute(id: string) { return `/game-gachas/${encodeURIComponent(id)}`; }
/** ゲームの画面（待機中・プレイ中）。遊び方・排出カードリスト・実績還元率は含まない。 */
export function isGamePlayPath(pathname: string) {
  return /^\/game-gachas\/[^/?#]+\/?(?:[?#]|$)/.test(pathname);
}
export function gameHowToRoute(id: string) { return `${gameRoute(id)}/how-to-play`; }
export function gameLineupRoute(id: string) { return `${gameRoute(id)}/lineup`; }
export function gameReturnsRoute(id: string) { return `${gameRoute(id)}/returns`; }
