"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type {
  GachaCategory,
  GachaSummaryCollection,
  LoginGachaSummary,
  PlatformProblemPresentation,
} from "@/lib/platform";
import { PageTitle } from "@/components/common/page-title";
import { presentPlatformProblem } from "@/lib/platform";
import { gameCategorySlug } from "@/lib/routes/game";
import { useGachaRestore } from "./use-gacha-restore";
import { usePublicClient } from "./public-client-provider";
import { CatalogLoading, CatalogMessage } from "./catalog-message";
import { GameCards, GamePages, GameShowcase, useGameCards } from "./game-cards";
import { GachaCard, LoginGachaCard } from "./gacha-card";
import { gachaSortFetchLimit, sortGachas, splitEndedGachas } from "./gacha-sort";

/** いちばん単価が高い1枚の位置（同額なら先の1枚）。黄色の枠で目立たせる。見た目だけで販売判断には使わない。 */
export function topPriceIndex(gachas: readonly { readonly price_points: number }[]): number {
  let best = -1;
  gachas.forEach((gacha, index) => {
    if (best < 0 || gacha.price_points > gachas[best]!.price_points) best = index;
  });
  return best;
}

type CatalogState =
  | { readonly status: "loading" }
  | { readonly status: "configuration-unavailable" }
  | { readonly status: "error"; readonly problem: PlatformProblemPresentation }
  | { readonly status: "ready"; readonly collection: GachaSummaryCollection };

export function GachaCatalog({ initialCategory }: { readonly initialCategory?: string }) {
  const router = useRouter();
  const { client, configurationAvailable } = usePublicClient();
  const [category, setCategory] = useState(initialCategory ?? "");
  const [categories, setCategories] = useState<readonly GachaCategory[]>([]);
  const [categoriesFailed, setCategoriesFailed] = useState(false);
  const games = useGameCards(category);
  const [loginGachas, setLoginGachas] = useState<readonly LoginGachaSummary[]>([]);
  const [requestKey, setRequestKey] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [state, setState] = useState<CatalogState>(
    configurationAvailable ? { status: "loading" } : { status: "configuration-unavailable" },
  );

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.listGachaCategories()
      .then(({ data }) => { if (active) setCategories(data.data); })
      .catch(() => { if (active) setCategoriesFailed(true); });
    // ログインボーナス・新規登録限定のオリパも一覧に出す。取得できなくても通常のオリパの表示は止めない。
    void client.listLoginGachas()
      .then(({ data }) => { if (active) setLoginGachas(data.items); })
      .catch(() => { if (active) setLoginGachas([]); });
    return () => { active = false; };
  }, [client]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      void client.listGachas({ limit: gachaSortFetchLimit, ...(category ? { category } : {}) })
        .then(({ data }) => { if (active) setState({ status: "ready", collection: data }); })
        .catch((error: unknown) => { if (active) setState({ status: "error", problem: presentPlatformProblem(error) }); });
    });
    return () => { active = false; };
  }, [category, client, requestKey]);

  function selectCategory(nextCategory: string) {
    if (nextCategory === category) return;
    setLoadingMore(false);
    setCategory(nextCategory);
    setState({ status: "loading" });
    const query = new URLSearchParams();
    if (nextCategory) query.set("category", nextCategory);
    router.replace(query.size > 0 ? `/gachas?${query.toString()}` : "/gachas");
  }

  useGachaRestore(retry);

  function retry() {
    setLoadingMore(false);
    setState({ status: "loading" });
    setRequestKey((current) => current + 1);
  }

  async function loadMore() {
    if (!client || state.status !== "ready" || loadingMore) return;
    const cursor = state.collection.meta.next_cursor;
    if (!state.collection.meta.has_more || !cursor) return;
    setLoadingMore(true);
    try {
      const { data } = await client.listGachas({ cursor, limit: gachaSortFetchLimit, ...(category ? { category } : {}) });
      setState((current) => current !== state ? current : {
        status: "ready",
        collection: {
          data: [...state.collection.data, ...data.data],
          meta: data.meta,
        },
      });
    } catch (error) {
      setState((current) => current !== state ? current : { status: "error", problem: presentPlatformProblem(error) });
    } finally {
      setLoadingMore(false);
    }
  }

  if (state.status === "configuration-unavailable") {
    return <CatalogMessage description="現在、オリパ情報を表示できません" title="オリパ一覧を表示できません" tone="error" />;
  }

  // 並びは「ゲーム → ログインボーナス・新規限定 → 通常のオリパ（新着順） → 販売を終えたオリパ」（2026-12-23 先方のご要望）。
  // ログインボーナスのオリパにはカテゴリーが無いので、「すべて」のときだけ、ゲームのすぐ下に出す。
  // 通常のオリパは新着順（販売開始が新しい順）。読み込み済みの分を、この画面の中で並べる。
  // 販売を終えたオリパ（完売・販売終了）は、いちばん下に公開終了日の新しい順で並べる。
  const sorted = state.status === "ready" ? splitEndedGachas(sortGachas(state.collection.data, "newest")) : { active: [], ended: [] };
  const gachas = sorted.active;
  const ended = sorted.ended;
  const bonus = category === "" ? loginGachas : [];
  const top = topPriceIndex(gachas);
  // カテゴリー「ゲーム」（スラッグ game）のときだけ、ゲームを専用の大きなカードで出す。
  const showcase = category === gameCategorySlug;
  const listed = showcase ? [] : games.items;
  return (
    <div className="catalog-browser">
      {showcase && <PageTitle headingAs="p" title="ゲーム" />}
      <nav aria-label="オリパの絞り込み" className="segment-tabs">
        <button aria-pressed={category === ""} disabled={loadingMore} onClick={() => selectCategory("")} type="button">すべて</button>
        {categories.map((item) => <button aria-pressed={category === item.slug} disabled={loadingMore} key={item.id} onClick={() => selectCategory(item.slug)} type="button">{item.name}</button>)}
      </nav>
      {categoriesFailed && <p className="catalog-browser__filter-note">カテゴリー選択肢を表示できませんでした。</p>}
      {state.status === "loading" && <CatalogLoading label="オリパを読み込み中" />}
      {state.status === "error" && <CatalogMessage action={retry} description={state.problem.message} title="オリパを取得できませんでした" tone="error" />}
      {games.empty && state.status === "ready" && gachas.length + bonus.length + ended.length === 0 && <CatalogMessage description="選択した条件で表示できるオリパはありません。" title="オリパがありません" />}
      {showcase && games.items.length > 0 && <GameShowcase cards={games.items} />}
      {gachas.length + bonus.length + ended.length + listed.length > 0 && (
        <>
          <div className="oripa-grid">
            <GameCards cards={listed} />
            {bonus.map((gacha) => <LoginGachaCard gacha={gacha} key={`login-${gacha.id}`} />)}
            {gachas.map((gacha, index) => <GachaCard gacha={gacha} highlight={index === top} key={`${gacha.id}-${index}`} priority={index < 3} />)}
            {ended.map((gacha, index) => <GachaCard gacha={gacha} key={`ended-${gacha.id}-${index}`} />)}
          </div>
          {state.status === "ready" && state.collection.meta.has_more && state.collection.meta.next_cursor && (
            <div className="catalog-browser__more"><button className="button button--dark" disabled={loadingMore} onClick={loadMore} type="button">{loadingMore ? "読み込み中…" : "さらに表示"}</button></div>
          )}
        </>
      )}
      <GamePages page={games} />
    </div>
  );
}
