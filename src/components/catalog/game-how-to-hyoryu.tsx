import type { CSSProperties } from "react";
import { GameDesignImage as Img } from "./game-design-image";
import type { HowToSlots } from "./game-how-to";

/** 遊び方：氷竜の塔。先方のデザイン（2026-12-26）の HTML をそのまま移したもの。文の途中の <wbr> と br.spb は改行位置の指定なので消さない。 */
export function HowToHyoryu({ pick, links, play, other }: HowToSlots) {
  return (
<div className="gh-stage ice">
<section className="gz top">
  {pick}
  <div className="gh-hero">
    <span className="cap">HOW TO PLAY</span>
    <Img className="lg" alt="氷竜の塔 ICE DRAGON TOWER" name="buhin/logo_hyoryu.webp" />
    <div className="ld">球を転が<wbr />して、<wbr />塔の頂上を<wbr />めざすゲームです。<b><br className="spb" />上の段へ行く<wbr />ほど、<wbr />大きい倍率の<wbr />扉が<wbr />並びます。</b></div>
  </div>
<div className="gh-motto"><div className="m"><Img alt="" name="buhin/h_ball.webp" /><div className="w">転がる</div><div className="d">球が坂を<br />転がります</div></div><div className="ar">▶</div><div className="m"><Img alt="" name="buhin/h_up.webp" /><div className="w">上がる</div><div className="d">UPの扉で<br />上の段へ</div></div><div className="ar">▶</div><div className="m"><Img alt="" name="buhin/h_ryu.webp" /><div className="w">頂上へ</div><div className="d">氷の竜が<br />待っています</div></div></div>
</section>
<div className="gz-obi"></div>
<section className="gz a">
<div className="gh-ch"><b>GAME FLOW</b></div>
<div className="gh-mini">1回引いたときの流れ</div>
  <div className="gh-lead">球が<wbr />転がりはじめたら、<wbr />あとは自動で<wbr />進みます。<br className="spb" />押したあとは<wbr />見ているだけで<wbr />終わります。</div>
  <div className="gh-steps">
<div className="gh-step"><div className="in"><span className="no">STEP 1</span><h4>球が坂を転がる</h4><p>PLAYを<wbr />押すと、<wbr />球が坂を<wbr />転がりはじめます。<b><br className="spb" />回っている<wbr />塔に当たって<wbr />弾かれながら</b>、<wbr />左右に<wbr />揺れます。</p><Img alt="1段目を転がっているところ" name="hyoryu_s1.webp" /><div className="fig">▲ 1段目を<wbr />転がっている<wbr />ところ</div></div></div>
<div className="gh-step"><div className="in"><span className="no">STEP 2</span><h4>どれかの扉に入る</h4><p>扉の上の<wbr />札で、<wbr />その先が<wbr />決まります。<b><br className="spb" />UPの扉に<wbr />入ると、<wbr />上の段へ<wbr />進みます。</b></p><Img alt="UPの扉に入ったところ" name="hyoryu_s2.webp" /><div className="fig">▲ UPの扉に<wbr />入ったところ</div></div></div>
<div className="gh-step"><div className="in"><span className="no">STEP 3</span><h4>倍率の札で当たり</h4><p>倍率の札に<wbr />入ると<wbr />当たりです。<b><br className="spb" />消費コイン × 倍率</b>の<wbr />コインに<wbr />なり、<br className="spb" />そのコインに<wbr />応じた<wbr />カードが<wbr />当たります。</p><Img alt="×2の扉に入ったところ" name="hyoryu_s3.webp" /><div className="fig">▲ ×2の扉に<wbr />入ったところ</div></div></div>
  </div>

<div className="gh-ch"><b>DOORS</b></div>
<div className="gh-mini">扉の札の見方</div>
  <div className="gh-items fuda">
<div className="i"><div className="tb"><span className="tg" style={{ background: "linear-gradient(#ffd45a,#f08a00)" } as CSSProperties}>↑UP</span></div><div><div className="n">上の段へ</div><div className="d">ひとつ上の<wbr />段へ<wbr />進みます。<b><wbr />3段目の<wbr />UPに<wbr />入ると、<wbr />頂上です。</b></div></div></div>
<div className="i"><div className="tb"><span className="tg" style={{ background: "#e8681a" } as CSSProperties}>×5</span></div><div><div className="n">当たり</div><div className="d"><b>消費コイン×札の<wbr />倍率</b>の<wbr />コインの<wbr />カードが<wbr />当たります。</div></div></div>
<div className="i"><div className="tb"><span className="tg" style={{ background: "linear-gradient(#1b3560,#081730)" } as CSSProperties}>OUT</span></div><div><div className="n">そこで終わり</div><div className="d">その段で<wbr />終わりです。<wbr />消費コインの<b><wbr />0.1倍ほど</b>に<wbr />なります。</div></div></div>
  </div>

<div className="gh-ch"><b>TOWER</b></div>
<div className="gh-mini">段ごとに並ぶ札</div>
  <div className="gh-jn">
<div className="in"><span className="no">頂上</span><div className="tx"><span className="ts"><span className="tg" style={{ background: "#1c9c6c" } as CSSProperties}>×10</span><span className="tg" style={{ background: "#d83a30" } as CSSProperties}>×20</span><span className="tg" style={{ background: "linear-gradient(95deg,#ff4d6d,#f0951a 28%,#46b843 50%,#2a9be8 72%,#a05cff)" } as CSSProperties}>×50</span></span><div className="d">いちばん<wbr />大きい<wbr />倍率だけが<wbr />並びます。<b><wbr />OUTは<wbr />ありません。</b></div></div></div><div className="in"><span className="no">3段目</span><div className="tx"><span className="ts"><span className="tg" style={{ background: "linear-gradient(#ffd45a,#f08a00)" } as CSSProperties}>↑UP</span><span className="tg" style={{ background: "#e03a7c" } as CSSProperties}>×3</span><span className="tg" style={{ background: "#e8681a" } as CSSProperties}>×5</span><span className="tg" style={{ background: "linear-gradient(#1b3560,#081730)" } as CSSProperties}>OUT</span></span><div className="d">UPの扉は<b><wbr />氷で<wbr />ふさがっています。</b></div></div></div><div className="in"><span className="no">2段目</span><div className="tx"><span className="ts"><span className="tg" style={{ background: "linear-gradient(#ffd45a,#f08a00)" } as CSSProperties}>↑UP</span><span className="tg" style={{ background: "#2766c4" } as CSSProperties}>×1</span><span className="tg" style={{ background: "#1c90c4" } as CSSProperties}>×1.2</span><span className="tg" style={{ background: "#5a49d8" } as CSSProperties}>×1.5</span><span className="tg" style={{ background: "#8c3ad8" } as CSSProperties}>×2</span><span className="tg" style={{ background: "linear-gradient(#1b3560,#081730)" } as CSSProperties}>OUT</span></span><div className="d">ここから<b><wbr />倍率の札</b>が<wbr />出てきます。</div></div></div><div className="in"><span className="no">1段目</span><div className="tx"><span className="ts"><span className="tg" style={{ background: "linear-gradient(#ffd45a,#f08a00)" } as CSSProperties}>↑UP</span><span className="tg" style={{ background: "linear-gradient(#1b3560,#081730)" } as CSSProperties}>OUT</span></span><div className="d">まずは<b>UPの<wbr />扉</b>を<wbr />めざします。</div></div></div>
  </div>
</section>
<div className="gz-obi"></div>
<section className="gz b">
<div className="gh-ch"><b>GIMMICKS</b></div>
<div className="gh-mini">塔のしかけ</div>
  <div className="gh-lead">どの<wbr />しかけも、<b><wbr />結果が<wbr />決まった<wbr />あとの<wbr />演出</b>です。</div>
  <div className="gh-items shikake">
<div className="i"><Img alt="" name="buhin/h_zou.webp" /><div><div className="n">ポケゾウ</div><div className="d">OUTに<wbr />入りそうな<wbr />とき、<wbr />体当たりで<wbr />球を<wbr />弾き返します。</div></div></div>
<div className="i"><Img alt="" name="buhin/h_fuku.webp" /><div><div className="n">ふくまる</div><div className="d">OUTの穴に<wbr />すっぽり<wbr />はまって、<wbr />お腹で球を<wbr />跳ね返します。</div></div></div>
<div className="i"><Img alt="" name="buhin/h_orika.webp" /><div><div className="n">オリカ</div><div className="d">OUTの扉の<wbr />シャッターを<wbr />引き下ろして、<wbr />球を<wbr />入れません。</div></div></div>
<div className="i"><i className="kin"></i><div><div className="n">金の球・虹の球</div><div className="d">いつもより<wbr />期待できる<wbr />球です。<wbr />虹のほうが<wbr />上です。<b><wbr />ただし、<wbr />OUTに<wbr />なることも<wbr />あります。</b></div></div></div>
<div className="i"><Img alt="" name="buhin/h_up.webp" /><div><div className="n">復活</div><div className="d">1段目で<wbr />OUTに<wbr />落ちても、<wbr />突き破って<wbr />2段目へ<wbr />上がることが<wbr />あります。</div></div></div>
  </div>
  <div className="gh-steps" style={{ marginTop: "26px" } as CSSProperties}>
<div className="gh-step"><div className="in"><span className="no">1〜3段目</span><h4>助っ人が来る</h4><p>OUTに<wbr />入りそうな<wbr />球を3人の<wbr />誰かが<b>止めに<wbr />来ることが<wbr />あります。</b></p><Img alt="ふくまるが助けに来たところ" name="hyoryu_tasuke.webp" /><div className="fig">▲ ふくまるが<wbr />助けに来た<wbr />ところ</div></div></div>
<div className="gh-step"><div className="in"><span className="no">3段目</span><h4>凍った扉</h4><p>UPの扉は<wbr />氷で<wbr />ふさがっています。<br className="spb" />球が当たると<b><wbr />割れて大きく<wbr />跳ね返り</b>、<br className="spb" />そこからもう<wbr />一度<wbr />転がります。</p><Img alt="凍った扉が割れたところ" name="hyoryu_tobira.webp" /><div className="fig">▲ 凍った扉が<wbr />割れたところ</div></div></div>
<div className="gh-step"><div className="in"><span className="no">頂上</span><h4>氷の竜</h4><p>頂上に着くと<wbr />現れて、<wbr />吹雪で球を<wbr />凍らせます。<b><br className="spb" />凍った球は<wbr />よく滑り</b>、<wbr />大きく<wbr />揺れながら扉へ<wbr />向かいます。</p><Img alt="氷の竜が現れたところ" name="hyoryu_ryu.webp" /><div className="fig">▲ 氷の竜が<wbr />現れたところ</div></div></div>
  </div>
</section>
<div className="gz-obi"></div>
<section className="gz c">
<div className="gh-ch"><b>PRIZE RANK</b></div>
<div className="gh-mini">倍率と等級</div>
  <div className="gh-lead">入った扉の<wbr />倍率で、<wbr />等級が<wbr />決まります。</div>
  <div className="gh-rank">
<div className="r"><span className="bd" style={{ "--c": "#F0315C" } as CSSProperties}>1等</span><span className="ts"><span className="tg" style={{ background: "linear-gradient(95deg,#ff4d6d,#f0951a 28%,#46b843 50%,#2a9be8 72%,#a05cff)" } as CSSProperties}>×50</span></span><span className="tx">頂上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#F08A00" } as CSSProperties}>2等</span><span className="ts"><span className="tg" style={{ background: "#1c9c6c" } as CSSProperties}>×10</span><span className="tg" style={{ background: "#d83a30" } as CSSProperties}>×20</span></span><span className="tx">頂上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#E0B400" } as CSSProperties}>3等</span><span className="ts"><span className="tg" style={{ background: "#e8681a" } as CSSProperties}>×5</span></span><span className="tx">3段目</span></div>
<div className="r"><span className="bd" style={{ "--c": "#2FB36B" } as CSSProperties}>4等</span><span className="ts"><span className="tg" style={{ background: "#8c3ad8" } as CSSProperties}>×2</span><span className="tg" style={{ background: "#e03a7c" } as CSSProperties}>×3</span></span><span className="tx">2・3段目</span></div>
<div className="r"><span className="bd" style={{ "--c": "#2E86DE" } as CSSProperties}>5等</span><span className="ts"><span className="tg" style={{ background: "#1c90c4" } as CSSProperties}>×1.2</span><span className="tg" style={{ background: "#5a49d8" } as CSSProperties}>×1.5</span></span><span className="tx">2段目</span></div>
<div className="r"><span className="bd" style={{ "--c": "#8A63D2" } as CSSProperties}>6等</span><span className="ts"><span className="tg" style={{ background: "#2766c4" } as CSSProperties}>×1</span><span className="tg" style={{ background: "linear-gradient(#1b3560,#081730)" } as CSSProperties}>OUT</span></span><span className="tx">1〜3段目</span></div>
  </div>
{links}
<div className="gh-ch"><b>GOOD TO KNOW</b></div>
<div className="gh-mini">知っておくと安心</div>
  <ul className="gh-know">
    <li><b>当たりは、<wbr />PLAYを<wbr />押した時点で<wbr />決まって<wbr />おります。</b><wbr />球や塔は、<wbr />その結果に<wbr />合わせて<wbr />動いているだけですので、<wbr />途中で操作を<wbr />しても結果は<wbr />変わりません。</li>
    <li>画面に出る<wbr />数字は、<wbr />実際の結果と<wbr />同じ<wbr />ものです。</li>
    <li>音が<wbr />出ますので、<wbr />気になる<wbr />ときは右上の<wbr />「音」で<wbr />止められます。<wbr />「高速」を<wbr />押すと、<wbr />演出が<wbr />早送りに<wbr />なります。</li>
    <li>消費コインは <wbr />− ＋ で<b><wbr />11段</b>から<wbr />選べます。<wbr />段ごとに<b><wbr />当たる<wbr />カードの<wbr />中身が<wbr />変わります。</b></li>
    <li>当たった<wbr />カードは、<wbr />そのまま<wbr />保持するか、<wbr />コインに<wbr />交換するかを、<wbr />結果の画面で<wbr />お選びいただけます。</li>
  </ul>
  {play}
  {other}
</section>
</div>
  );
}
