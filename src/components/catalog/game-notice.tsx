"use client";

import "@/styles/game-design.css";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { gameLineupRoute } from "@/lib/routes/game";
import { parseGameNotice, splitEmphasis, type NoticeBlock } from "@/lib/presentation/game-notice-text";
import { useGameDetail, type GameLive } from "./game-detail-state";

const number = new Intl.NumberFormat("ja-JP");

function Text({ children }: { readonly children: string }) {
  return splitEmphasis(children).map((part, index) => part.bold ? <b key={index}>{part.text}</b> : part.text);
}

function Block({ block }: { readonly block: NoticeBlock }) {
  switch (block.type) {
    case "banner": return <p className="popttl"><Text>{block.text}</Text></p>;
    case "heading": return <h4><Text>{block.text}</Text></h4>;
    case "paragraph": return <p><Text>{block.text}</Text></p>;
    case "formula": return <div className="fml">{block.items.map((item, index) => <span key={index}><Text>{item}</Text></span>)}</div>;
    case "list": return <div className="warn"><ul>{block.items.map((item, index) => <li key={index}><Text>{item}</Text></li>)}</ul></div>;
    case "table": return <div className="kv">{block.rows.map((row, index) => (
      <div className="r" key={index}>
        <div className="k">{row.name}</div>
        <div className="v">{row.lines.map((line, at) => <span key={at}><Text>{line}</Text></span>)}</div>
      </div>
    ))}</div>;
  }
}

export function betRange(bets: GameLive["bets"]) {
  const coins = bets.map((bet) => bet.betCoin);
  const min = Math.min(...coins);
  const max = Math.max(...coins);
  return min === max ? number.format(min) : `${number.format(min)}〜${number.format(max)}`;
}

/**
 * プレイ前の重要事項（デザイン 17）。「確認した」でゲームへ進み、「閉じる」で元の画面に戻る。
 * 文章は管理画面の「重要事項」。取得できるまでは「確認した」を押せない。
 */
type NoticeProps = {
  readonly id: string;
  readonly title: string;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
};

export function GameNotice(props: NoticeProps) {
  const detail = useGameDetail(props.id);
  return <GameNoticeDialog {...props} {...detail} />;
}

export function GameNoticeDialog({ id, title, onClose, onConfirm, state, reload }: NoticeProps & ReturnType<typeof useGameDetail>) {
  const heading = useId();
  const card = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    card.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") return close.current();
      if (event.key !== "Tab" || !card.current) return;
      const items = [...card.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex='0']")];
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === edge || !card.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  const live = state.status === "live" ? state.detail : null;
  const blocks = parseGameNotice(live?.importantNotes ?? "");
  const banner = blocks[0]?.type === "banner" ? blocks[0] : null;
  // ボタンの列の中に置くと、その列の見た目の指定を受けてしまうので、body の直下に出す。
  return createPortal(<div className="game-design pop-veil">
    <section aria-labelledby={heading} aria-modal="true" className="pop" ref={card} role="dialog" tabIndex={-1}>
      <div className="ttl">
        <h3 id={heading}>ゲームオリパ プレイ前のご確認</h3>
        <button aria-label="閉じる" className="x" onClick={onClose} type="button">×</button>
      </div>
      <div className="who">{live?.title ?? title}{live && <>／消費コイン <b>{betRange(live.bets)}</b></>}</div>
      {banner && <Block block={banner} />}
      <div aria-label="重要事項" className="body" role="region" tabIndex={0}>
        {live ? <>
          {blocks.length === 0 && <p>重要事項は登録されていません。</p>}
          {blocks.slice(banner ? 1 : 0).map((block, index) => <Block block={block} key={index} />)}
          <Link className="more" href="/pages/tradelaw" rel="noopener" target="_blank">特定商取引法に基づく表示をすべて見る ›</Link>
        </> : state.status === "loading" ? <p role="status">重要事項を読み込み中…</p>
          : state.status === "failed" ? <div role="alert">
            <p>重要事項を取得できませんでした。</p>
            <button className="more" onClick={reload} type="button">もう一度読み込む</button>
          </div> : <p role="alert">このオリパは、いまはご利用いただけません。</p>}
      </div>
      <div className="ft">
        <div className="btns">
          <button className="no" onClick={onClose} type="button">閉じる</button>
          <button className="ok" disabled={!live} onClick={onConfirm} type="button">確認した</button>
        </div>
        <Link className="cardlink" href={gameLineupRoute(id)}>排出カードリスト</Link>
      </div>
    </section>
  </div>, document.body);
}
