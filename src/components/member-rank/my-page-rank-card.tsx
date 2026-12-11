import Link from "next/link";
import { isCumulativeMemberRank, type MyMemberRank } from "@/lib/platform/member-rank-client";
import { memberRankRoute } from "@/lib/routes/navigation";
import { formatRankNumber, rankToneClass } from "./member-rank-parts";

/**
 * マイページの上部の会員ランク（デザイン 10_マイページ）。機能が無効のとき・読めないときは出さない。
 * メーターは Platform が返した「いまのランクポイント」と「次のランクまでの残り」をそのまま割合にしただけで、
 * ランクの判定はしない。
 */
export function MyPageRankCard({ rank }: { readonly rank: MyMemberRank | null }) {
  if (!rank?.enabled) return null;
  const next = rank.next_rank;
  const goal = next ? rank.rank_points + next.remaining : 0;
  const percent = next && goal > 0 ? Math.min(100, Math.max(0, Math.round((rank.rank_points / goal) * 100))) : 100;
  return (
    <Link aria-label={`会員ランク ${rank.rank.name}`} className={`mypage-rank ${rankToneClass(rank.rank.code)}`} href={memberRankRoute}>
      <span className="mypage-rank__top">
        <strong className="mypage-rank__name">{rank.rank.name}</strong>
        <span className="mypage-rank__points">{isCumulativeMemberRank(rank) ? "累計ランクポイント" : "ランクポイント"} {formatRankNumber(rank.rank_points)}</span>
      </span>
      <span className="mypage-rank__next">
        {next
          ? next.remaining === 0 ? `${next.name}の条件到達・ランク反映待ち` : `次の ${next.name} まであと ${formatRankNumber(next.remaining)}`
          : "最上位のランクです"}
      </span>
      <span aria-hidden="true" className="mypage-rank__meter"><i style={{ width: `${percent}%` }} /></span>
    </Link>
  );
}
