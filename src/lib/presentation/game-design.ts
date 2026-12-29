import { brandAssetUrl } from "@/lib/brand-assets";
import manifest from "@/lib/brand-assets.manifest.json";

/**
 * ゲームオリパの見た目（先方デザイン 2026-12-23、氷竜の塔は 2026-12-26）。
 * どのゲームの絵を使うかは、公開APIにゲームの種類の項目ができるまで、タイトルに含まれる名前で見分ける。
 * 当てはまらないタイトルでは、絵を使わない共通の見た目で出す。
 */
const gameKinds = ["kouzan", "rush", "hyoryu"] as const;
export type GameKind = (typeof gameKinds)[number];

export function gameKind(title: string | null | undefined): GameKind | null {
  if (!title) return null;
  if (title.includes("オリポケ鉱山")) return "kouzan";
  if (title.includes("オリポケラッシュ")) return "rush";
  if (title.includes("氷竜の塔")) return "hyoryu";
  return null;
}

/** 管理画面のタグ「荒さ：マイルド」から「マイルド」を取り出す。付いていなければ札を出さない。 */
export function gameVolatility(tags: readonly { readonly name: string }[]): string | null {
  for (const { name } of tags) {
    const value = /^荒さ[\s:：／/]*(.+)$/.exec(name.trim())?.[1]?.trim();
    if (value) return value;
  }
  return null;
}

export function gameDesignImageUrl(name: string) {
  return brandAssetUrl(`game/${name}`);
}

/** CSS の背景画像を、配信元（CDN／サイト内）に合わせた URL で渡す。CSS には URL を書かない。 */
export function gameDesignVariables(kind: GameKind): React.CSSProperties {
  const others = gameKinds.filter((name) => name !== kind).map((name) => `${name}_`);
  return Object.fromEntries(manifest.files
    .map((file) => /^game\/asobi\/([a-z0-9_]+)\.[a-z]+$/.exec(file.relative_path))
    .filter((match) => match !== null && !others.some((other) => match[1]!.startsWith(other)))
    .map((match) => [`--img-${match![1]}`, `url("${brandAssetUrl(match![0])}")`])) as React.CSSProperties;
}
