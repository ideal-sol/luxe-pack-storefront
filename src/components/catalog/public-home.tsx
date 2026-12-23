"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type {
  ContentBanner,
  ContentNoticeSummary,
  GachaSummary,
  LoginGachaSummary,
  PlatformProblemPresentation,
} from "@/lib/platform";
import { presentPlatformProblem } from "@/lib/platform";
import { PageContainer } from "@/components/layout/page-container";
import { useGachaRestore } from "./use-gacha-restore";
import { usePublicClient } from "./public-client-provider";
import { CatalogLoading, CatalogMessage } from "./catalog-message";
import { GameCards, GamePages, useGameCards } from "./game-cards";
import { GachaCard, LoginGachaCard } from "./gacha-card";
import { HomeBannerCarousel } from "./home-banner-carousel";
import { sortGachas, splitEndedGachas } from "./gacha-sort";
import { HomeGuide } from "./home-guide";

/** ホームに出すオリパの件数の上限（Platform の一覧の上限）。 */
const homeGachaLimit = 100;

type NoticeState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | { readonly status: "ready"; readonly notices: readonly ContentNoticeSummary[] };

type BannerState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | { readonly status: "ready"; readonly banners: readonly ContentBanner[] };

type GachaState =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly problem: PlatformProblemPresentation }
  | { readonly status: "ready"; readonly gachas: readonly GachaSummary[] };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeZone: "Asia/Tokyo" }).format(new Date(value));
}

/**
 * ホーム（デザイン最終版 2026-11-13）。
 * 上から、キャンペーンの帯（横に自動でスライド）→ オリパの一覧。見出し・説明文・並べ替えは置かない。
 * ゲーム、ログインボーナス・新規登録限定、取得済みの通常オリパ、販売を終えたオリパの順に並べる。
 */
export function PublicHome() {
  const { client, configurationAvailable } = usePublicClient();
  const [gachaRequestKey, setGachaRequestKey] = useState(0);
  const [gachaState, setGachaState] = useState<GachaState>({ status: "loading" });
  const games = useGameCards();
  const [loginGachas, setLoginGachas] = useState<readonly LoginGachaSummary[]>([]);
  const [bannerState, setBannerState] = useState<BannerState>({ status: "loading" });
  const [noticeState, setNoticeState] = useState<NoticeState>({ status: "loading" });

  useEffect(() => {
    if (!client) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      void client.listGachas({ limit: homeGachaLimit }).then(({ data }) => {
        if (active) setGachaState({ status: "ready", gachas: data.data });
      }).catch((error: unknown) => {
        if (active) setGachaState({ status: "error", problem: presentPlatformProblem(error) });
      });
      // ログインボーナスは取得できなくても、通常のオリパの表示を止めない。
      void client.listLoginGachas().then(({ data }) => {
        if (active) setLoginGachas(data.items);
      }).catch(() => {
        if (active) setLoginGachas([]);
      });
    });
    return () => { active = false; };
  }, [client, gachaRequestKey]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    // キャンペーンの帯とお知らせは、取得できなければその区画を出さない（オリパの表示を優先する）。
    void client.listBanners()
      .then(({ data }) => { if (active) setBannerState({ status: "ready", banners: data.items }); })
      .catch(() => { if (active) setBannerState({ status: "error" }); });
    void client.listNotices({ limit: 3 })
      .then(({ data }) => { if (active) setNoticeState({ status: "ready", notices: data.items }); })
      .catch(() => { if (active) setNoticeState({ status: "error" }); });
    return () => { active = false; };
  }, [client]);

  useGachaRestore(retryGachas);

  function retryGachas() {
    setGachaState({ status: "loading" });
    setGachaRequestKey((current) => current + 1);
  }

  if (!configurationAvailable) {
    return <PageContainer className="public-home-state"><CatalogMessage description="現在、オリパ情報を表示できません" title="公開情報を表示できません" tone="error" /></PageContainer>;
  }

  // 並びは「ゲーム → ログインボーナス・新規限定 → 通常のオリパ（新着順） → 販売を終えたオリパ」（2026-12-23 先方のご要望）。
  // 販売を終えたオリパ（完売・販売終了）は、いちばん下に公開終了日の新しい順で並べる。強調するカードにはしない。
  const { active: gachas, ended } = gachaState.status === "ready"
    ? splitEndedGachas(sortGachas(gachaState.gachas, "newest"))
    : { active: [], ended: [] };
  const [first, ...rest] = gachas;
  const empty = games.empty && gachaState.status === "ready" && gachas.length === 0 && ended.length === 0 && loginGachas.length === 0;
  return (
    <>
      {bannerState.status === "ready" && bannerState.banners.length > 0 && (
        <section aria-label="キャンペーン" className="home-campaigns">
          <HomeBannerCarousel banners={bannerState.banners} />
        </section>
      )}

      <section aria-busy={gachaState.status === "loading"} aria-label="オリパ" className="home-oripas">
        <PageContainer>
          <h1 className="visually-hidden">オリパ</h1>
          {gachaState.status === "loading" && <CatalogLoading label="オリパを読み込み中" />}
          {gachaState.status === "error" && <CatalogMessage action={retryGachas} description={gachaState.problem.message} title="オリパを取得できませんでした" tone="error" />}
          {loginGachas.length + gachas.length + ended.length + games.items.length > 0 && (
            <div className="oripa-grid">
              <GameCards cards={games.items} />
              {loginGachas.map((gacha) => <LoginGachaCard gacha={gacha} key={`login-${gacha.id}`} />)}
              {first && <GachaCard gacha={first} highlight key={first.id} priority />}
              {rest.map((gacha, index) => <GachaCard gacha={gacha} key={gacha.id} priority={index < 1} />)}
              {ended.map((gacha) => <GachaCard gacha={gacha} key={`ended-${gacha.id}`} />)}
            </div>
          )}
          <GamePages home page={games} />
          {empty && <CatalogMessage description="現在表示できるオリパはありません。" title="ラインナップを準備中です" />}
        </PageContainer>
      </section>

      <HomeGuide />

      {noticeState.status === "ready" && noticeState.notices.length > 0 && (
        <section aria-labelledby="home-notice-heading" className="home-notices">
          <PageContainer>
            <div className="home-plain-heading">
              <h2 id="home-notice-heading">お知らせ</h2>
              <Link href="/notices">一覧を見る <span aria-hidden="true">→</span></Link>
            </div>
            <div className="notice-list">{noticeState.notices.map((notice) => <Link href={`/notices/${notice.id}`} key={notice.id}><time dateTime={notice.publish_start_at}>{formatDate(notice.publish_start_at)}</time>{notice.title}</Link>)}</div>
          </PageContainer>
        </section>
      )}
    </>
  );
}
