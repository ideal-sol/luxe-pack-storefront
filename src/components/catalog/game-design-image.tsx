import { gameDesignImageUrl } from "@/lib/presentation/game-design";

/** デザインに付いてきた固定の絵。大きさは CSS で決まる。 */
export function GameDesignImage({ alt, className, name }: { readonly alt: string; readonly className?: string; readonly name: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 固定のブランド素材は静的配信のみで最適化不要
  return <img alt={alt} className={className} loading="lazy" src={gameDesignImageUrl(name)} />;
}
