"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicComponents } from "@oripa/storefront-client";
import { gameId } from "@/lib/game-route";
import { validateDetail } from "@/lib/game/protocol";
import { isPlatformNotFound } from "@/lib/platform/problem-details";
import { usePublicClient } from "./public-client-provider";

type Schemas = PublicComponents["schemas"];
export type GameLive = Schemas["GameLiveDetail"];
export type GameCard = Schemas["GameCatalogCard"];
export type GameDetailState =
  | { readonly status: "loading" }
  | { readonly status: "missing" }
  | { readonly status: "ended" }
  | { readonly status: "failed" }
  | { readonly status: "live"; readonly detail: GameLive };

/** 公開中のゲームオリパの内容。reload は、公開の内容が入れ替わったとき・失敗したときの取り直し。 */
export function useGameDetail(id: string, refreshOnResume = false) {
  const { client } = usePublicClient();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ id: string; attempt: number; state: GameDetailState }>();
  const valid = gameId(id);
  useEffect(() => {
    if (!client || !valid) return;
    let active = true;
    const done = (state: GameDetailState) => { if (active) setResult({ id, attempt, state }); };
    void client.getGameGacha(id)
      .then(({ data }) => {
        validateDetail(data);
        done(data.publicState === "ended" ? { status: "ended" } : { status: "live", detail: data });
      })
      .catch((error: unknown) => done({ status: isPlatformNotFound(error) ? "missing" : "failed" }));
    return () => { active = false; };
  }, [attempt, client, id, valid]);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    if (!refreshOnResume) return;
    const resume = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [refreshOnResume, reload]);
  const state: GameDetailState = !valid ? { status: "missing" } : !client ? { status: "failed" }
    : result?.id === id && result.attempt === attempt ? result.state : { status: "loading" };
  return { state, reload };
}

/** 販売中のゲームの一覧（切り替えのボタン用）。取得できなくても、画面の本体は止めない。 */
export function useGameChoices() {
  const { client } = usePublicClient();
  const [cards, setCards] = useState<readonly GameCard[]>([]);
  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.listGameGachas({ limit: 100 })
      .then(({ data }) => { if (active) setCards(data.items.filter((card) => gameId(card.id))); })
      .catch(() => { if (active) setCards([]); });
    return () => { active = false; };
  }, [client]);
  return cards;
}
