import Link from "next/link";
import { gameListRoute } from "@/lib/routes/game";

/** ゲームの画面にはヘッダーが無いので、戻る道はこのリンクだけ。どの状態でも必ず出す。 */
export function GameBackLink() {
  return <Link className="gp-back" href={gameListRoute}><span aria-hidden="true">‹</span>ゲーム一覧へ戻る</Link>;
}
