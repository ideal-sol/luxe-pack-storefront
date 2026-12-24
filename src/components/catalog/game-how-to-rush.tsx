import type { CSSProperties } from "react";
import { GameDesignImage as Img } from "./game-design-image";
import type { HowToSlots } from "./game-how-to";

/** 遊び方：オリポケラッシュ。先方のデザイン（2026-12-23）の HTML をそのまま移したもの。文の途中の <wbr> と br.spb は改行位置の指定なので消さない。 */
export function HowToRush({ pick, links, play, other }: HowToSlots) {
  return (
<div className="gh-stage lite">
<section className="gz top">
  {pick}

  <div className="gh-hero">
    <span className="cap">HOW TO PLAY</span>
    <Img className="lg" alt="オリポケラッシュ" name="buhin/logo_rush.webp" />
    <div className="ld">同じ<wbr />キャンディを<wbr />5個以上<wbr />つなげて消す<wbr />ゲームです。<b><br className="spb" />同じマスで<wbr />当たる<wbr />たびに、<wbr />倍率が<wbr />育っていきます。</b></div>
  </div>

<div className="gh-motto"><div className="m"><Img alt="" name="buhin/r_jelly.webp" /><div className="w">そろう</div><div className="d">同じ<wbr />キャンディが<br />5個以上<wbr />つながります</div></div><div className="ar">▶</div><div className="m"><Img alt="" name="buhin/r_pokezou.webp" /><div className="w">消える</div><div className="d">消えたぶんが<br />コインに<wbr />なります</div></div><div className="ar">▶</div><div className="m"><Img alt="" name="buhin/r_orb.webp" /><div className="w">倍になる</div><div className="d">同じマスで<wbr />当たると<br />倍率が育ちます</div></div></div>

</section>
<div className="gz-obi oc"></div>
<section className="gz a">
<div className="gh-ch"><b>GAME FLOW</b></div>
<div className="gh-mini">1回引いたときの流れ</div>
  <div className="gh-lead">1回引くと、<wbr />盤が<b><wbr />10回</b>落ちてきます。<br className="spb" />あとは自動で<wbr />進みますので、<br className="spb" />押したあとは<wbr />見ているだけで<wbr />終わります。</div>
  <div className="gh-steps">
<div className="gh-step"><div className="in">
      <span className="no">STEP 1</span>
      <h4>盤が落ちてくる</h4>
      <p>7列×7行の<wbr />盤に、<wbr />キャンディが<wbr />上から<wbr />落ちてきます。<b><br className="spb" />同じ<wbr />キャンディが<wbr />タテヨコに<wbr />5個以上<wbr />つながると<wbr />当たり</b>です。</p>
      <Img alt="盤が落ちてきたところ" name="rush_s1.webp" />
      <div className="fig">▲ 盤が<wbr />落ちてきた<wbr />ところ</div>
    </div></div>
<div className="gh-step"><div className="in">
      <span className="no">STEP 2</span>
      <h4>つながると消える</h4>
      <p>つながった<wbr />キャンディが<wbr />消えて、<b><br className="spb" />消えたぶんが<wbr />コインに<wbr />なります</b>。<br className="spb" />つながった<wbr />数が多い<wbr />ほど、<wbr />コインは<wbr />大きく<wbr />伸びます。<br className="spb" />消えた<wbr />ところには<wbr />上から<wbr />落ちてきて、<wbr />そのまま<b><wbr />連鎖</b>します。</p>
      <Img alt="当たって消えたところ" name="rush_s2.webp" />
      <div className="fig">▲ 当たって<wbr />消えたところ</div>
    </div></div>
<div className="gh-step"><div className="in">
      <span className="no">STEP 3</span>
      <h4>倍率が残って育つ</h4>
      <p>当たった<wbr />マスには枠が<wbr />残り、<b><br className="spb" />同じマスで<wbr />もう一度<wbr />当たると<wbr />倍率が<wbr />付きます</b>。<br className="spb" />盤に出ている<wbr />倍率の<wbr />合計が、<wbr />その回の<wbr />コインに<wbr />掛かります。<br className="spb" />10回まわり<wbr />終わると、<br className="spb" />出たコインに<wbr />応じた<wbr />カードが<wbr />当たります。</p>
      <Img alt="倍率スポットが育ったところ" name="rush_s3.webp" />
      <div className="fig">▲ 倍率スポットが<wbr />育ったところ</div>
    </div></div>
  </div>

<div className="gh-ch"><b>CLUSTER RULE</b></div>
<div className="gh-mini">当たりの形</div>
  <div className="gh-hit"><div className="k"><div className="t ok">当たり</div><div className="bd5"><span className=""><Img alt="" name="buhin/c_heart.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span><span className="at"><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className=""><Img alt="" name="buhin/c_bagcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className="at"><Img alt="" name="buhin/c_jelly.webp" /></span><span className="at"><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_heart.webp" /></span><span className=""><Img alt="" name="buhin/c_bagcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span><span className="at"><Img alt="" name="buhin/c_jelly.webp" /></span><span className="at"><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className=""><Img alt="" name="buhin/c_rainbow.webp" /></span><span className=""><Img alt="" name="buhin/c_heart.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className="at"><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span></div><div className="fig">タテヨコに<wbr />6個つながっています</div></div><div className="k"><div className="t ng">当たりではありません</div><div className="bd5"><span className=""><Img alt="" name="buhin/c_heart.webp" /></span><span className=""><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className=""><Img alt="" name="buhin/c_bagcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className=""><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_heart.webp" /></span><span className=""><Img alt="" name="buhin/c_bagcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className=""><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_rainbow.webp" /></span><span className=""><Img alt="" name="buhin/c_rainbow.webp" /></span><span className=""><Img alt="" name="buhin/c_heart.webp" /></span><span className=""><Img alt="" name="buhin/c_jelly.webp" /></span><span className=""><Img alt="" name="buhin/c_blue.webp" /></span><span className=""><Img alt="" name="buhin/c_swirlcandy.webp" /></span></div><div className="fig">ななめは<wbr />数えないので、<wbr />3個だけです</div></div></div>
  <div className="gh-tips">
    <div className="t"><span className="n">1</span><span className="x">つながりは<b><wbr />タテと<wbr />ヨコ</b>だけで<wbr />数えます。<wbr />ななめは<wbr />つながりません。</span></div>
    <div className="t"><span className="n">2</span><span className="x"><b>5個以上</b>で<wbr />当たりです。<wbr />4個では<wbr />当たりに<wbr />なりません。</span></div>
    <div className="t"><span className="n">3</span><span className="x">つながった<wbr />数が多い<wbr />ほど、<b><wbr />もらえる<wbr />コインが<wbr />大きく<wbr />伸びます。</b></span></div>
    <div className="t"><span className="n">4</span><span className="x">消えたあとに<wbr />落ちてきて、<wbr />またそろえば<b><wbr />続けて<wbr />当たります<wbr />（連鎖）。</b></span></div>
  </div>

<div className="gh-ch"><b>CANDY</b></div>
<div className="gh-mini">キャンディ</div>
  <div className="gh-lead">キャンディは<wbr />7種類<wbr />ございます。<br className="spb" />数字は、<wbr />消費コイン2,000で<b><wbr />5個そろった<wbr />ときに<wbr />もらえる<wbr />コイン</b>です。<b><br className="spb" />出やすい<wbr />キャンディほど、<br className="spb" />もらえる<wbr />コインは<wbr />控えめ</b>に<wbr />なります。</div>
  <div className="gh-zukan b3">
<div className="z"><Img alt="" name="buhin/c_rainbow.webp" /><div className="n">虹キャンディ</div><div className="v">80<small>コイン</small></div></div>
<div className="z"><Img alt="" name="buhin/c_fukuame.webp" /><div className="n">ふくまるキャンディ</div><div className="v">40<small>コイン</small></div></div>
<div className="z"><Img alt="" name="buhin/c_swirlcandy.webp" /><div className="n">うずまきキャンディ</div><div className="v">24<small>コイン</small></div></div>
<div className="z"><Img alt="" name="buhin/c_bagcandy.webp" /><div className="n">つつみキャンディ</div><div className="v">16<small>コイン</small></div></div>
<div className="z"><Img alt="" name="buhin/c_heart.webp" /><div className="n">ハートグミ</div><div className="v">10<small>コイン</small></div></div>
<div className="z"><Img alt="" name="buhin/c_blue.webp" /><div className="n">ソーダキャンディ</div><div className="v">7<small>コイン</small></div></div>
<div className="z"><Img alt="" name="buhin/c_jelly.webp" /><div className="n">ゼリービーンズ</div><div className="v">5<small>コイン</small></div></div>
  </div>
  <div className="gh-lead" style={{ margin: "13px 0 9px" } as CSSProperties}><b>つながった<wbr />数が多い<wbr />ほど、<wbr />コインは<wbr />大きく<wbr />伸びます。</b><br className="spb" />下は、<wbr />5個のときを<wbr />1とした<wbr />ときの<wbr />伸び方です。</div>
  <div className="gh-chips">
    <span>5個 ×1</span><span>6個 ×1.8</span><span>7個 ×3</span><span>8〜9個 ×6</span>
    <span>10〜11個 ×12</span><span>12〜14個 ×30</span><span>15〜19個 ×90</span><span className="hot">20個以上 ×400</span>
  </div>

<div className="gh-ch"><b>MULTIPLIER</b></div>
<div className="gh-mini">倍率スポット</div>
  <div className="gh-mult">
    <Img alt="倍率スポット" name="buhin/r_orb.webp" />
    <div className="tx">当たった<wbr />マスには<b>枠</b>が<wbr />残ります。<b><wbr />同じマスで<wbr />もう一度<wbr />当たると<wbr />×2</b>になり、<wbr />そこから<b><wbr />×2 → ×4 → ×8 …</b>と<wbr />倍に<wbr />育ちます。<wbr />スポットは<b><wbr />10回が<wbr />終わるまで<wbr />消えません。</b></div>
  </div>
  <div className="gh-chips">
    <span>×2</span><span>×4</span><span>×8</span><span>×16</span><span>×32</span>
    <span>×64</span><span className="hot">… ×1024</span>
  </div>
  <div className="gh-lead" style={{ margin: "12px 0 10px" } as CSSProperties}><b>盤に出ている<wbr />スポットの<wbr />合計</b>が、<br className="spb" />その回の<wbr />コインに<wbr />掛かります。</div>
  <div className="gh-fml">
    <div className="u"><Img alt="" name="buhin/r_orb.webp" /><span>×2</span></div>
    <div className="op">＋</div>
    <div className="u"><Img alt="" name="buhin/r_orb.webp" /><span>×4</span></div>
    <div className="op">＋</div>
    <div className="u"><Img alt="" name="buhin/r_orb.webp" /><span>×8</span></div>
    <div className="eq">=</div>
    <div className="rs">×14</div>
  </div>

<div className="gh-ch"><b>GUMBALL</b></div>
<div className="gh-mini">ガムボールマシン</div>
  <div className="gh-mult">
    <Img alt="ガムボールマシン" name="buhin/r_gacha.webp" />
    <div className="tx">キャンディと<wbr />一緒に<wbr />落ちてくることが<wbr />あります。<b><wbr />1つの盤に<wbr />3つ<wbr />そろうと、<wbr />残りの回数が<wbr />3回増えます。</b>
    <wbr />1つや2つで<wbr />止まった回は<wbr />増えません。</div>
  </div>

<div className="gh-ch"><b>GROWING</b></div>
<div className="gh-mini">10回の育ち方</div><div className="gh-jn"><div className="in"><span className="no">はじめ</span><div className="tx"><div className="k">盤をならす</div><div className="d">1〜2回目は、<wbr />まだ<wbr />スポットが<wbr />ほとんど<wbr />ありません。<wbr />ここは<b><wbr />当たっても<wbr />小さい</b>ので、<wbr />目盛りは<wbr />動きません。</div></div></div><div className="in"><span className="no">なかば</span><div className="tx"><div className="k">スポットが増える</div><div className="d">同じマスで<wbr />当たるたびに<wbr />倍に<wbr />なります。<b><wbr />合計が二桁に<wbr />乗ると</b>、<wbr />1回の<wbr />当たりで<wbr />大きく<wbr />跳ねます。</div></div></div><div className="in"><span className="no">おわり</span><div className="tx"><div className="k">大きく掛かる</div><div className="d">9〜10回目は、<wbr />育った<wbr />スポットが<wbr />そのまま<wbr />掛かります。<b><wbr />伸びるのは<wbr />たいていここ</b>ですので、<wbr />最後まで<wbr />見ていてください。</div></div></div></div>

</section>
<div className="gz-obi oc"></div>
<section className="gz c">
<div className="gh-ch"><b>PRIZE LADDER</b></div>
<div className="gh-mini">下の札の見方</div>
  <div className="gh-lead">盤の下に並ぶ<wbr />6つの札は、<b><br className="spb" />獲得コインが<wbr />その額に<wbr />届くと<wbr />光ります。</b><br className="spb" />札の数字は<wbr />「消費コイン×その<wbr />段の<wbr />倍率」ですので、<br className="spb" />消費コインを<wbr />変えると<wbr />一緒に<wbr />変わります。</div>
  <div className="gh-big" style={{ marginBottom: "11px" } as CSSProperties}><div className="in">
    <Img alt="段の札" name="rush_ladder.webp" />
    <div className="fig">▲ 消費コイン 2,000 の<wbr />ときの札</div>
  </div></div>
  <div className="gh-rank">
<div className="r"><span className="bd" style={{ "--c": "#F0315C" } as CSSProperties}>1等</span><span className="mu">50倍以上</span><span className="tx">消費コインの<wbr />50倍以上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#F08A00" } as CSSProperties}>2等</span><span className="mu">10倍以上</span><span className="tx">消費コインの<wbr />10倍以上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#E0B400" } as CSSProperties}>3等</span><span className="mu">5倍以上</span><span className="tx">消費コインの<wbr />5倍以上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#2FB36B" } as CSSProperties}>4等</span><span className="mu">2倍以上</span><span className="tx">消費コインの<wbr />2倍以上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#2E86DE" } as CSSProperties}>5等</span><span className="mu">1.2倍以上</span><span className="tx">消費コインの<wbr />1.2倍以上</span></div>
<div className="r"><span className="bd" style={{ "--c": "#8A63D2" } as CSSProperties}>6等</span><span className="mu">1.2倍未満</span><span className="tx">そこまで<wbr />届かなかった</span></div>
  </div>
  <div className="gh-lead" style={{ margin: "11px 0 0" } as CSSProperties}>
    いちばん下の<wbr />6等は表の<wbr />最低額ですので、<wbr />必ず<wbr />光ります。
  </div>

{links}

<div className="gh-ch"><b>GOOD TO KNOW</b></div>
<div className="gh-mini">知っておくと安心</div>  <ul className="gh-know">
    <li><b>当たりは、<wbr />プレイを<wbr />押した時点で<wbr />決まって<wbr />おります。</b><wbr />盤や<wbr />キャンディは、<wbr />その結果に<wbr />合わせて<wbr />動いているだけですので、<wbr />途中で操作を<wbr />しても結果は<wbr />変わりません。</li>
    <li>画面に出る<wbr />数字は、<wbr />実際の結果と<wbr />同じ<wbr />ものです。</li>
    <li>音が<wbr />出ますので、<wbr />気になる<wbr />ときは右上の<wbr />「音」で<wbr />止められます。<wbr />「高速」を<wbr />押すと、<wbr />演出が<wbr />早送りに<wbr />なります。</li>
    <li>消費コインは <wbr />＋ − で<b><wbr />11段</b>から<wbr />選べます。<wbr />段ごとに<b><wbr />当たる<wbr />カードの<wbr />中身が<wbr />変わります。</b></li>
    <li>当たった<wbr />カードは、<wbr />そのまま<wbr />保持するか、<wbr />コインに<wbr />交換するかを、<wbr />結果の画面で<wbr />お選びいただけます。</li>
  </ul>

  {play}
  {other}
</section>
</div>
  );
}
