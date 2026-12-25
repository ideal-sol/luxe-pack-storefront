import type { CSSProperties } from "react";
import { GameDesignImage as Img } from "./game-design-image";
import type { HowToSlots } from "./game-how-to";

/** 遊び方：オリポケ鉱山。先方のデザイン（2026-12-23）の HTML をそのまま移したもの。文の途中の <wbr> と br.spb は改行位置の指定なので消さない。 */
export function HowToKouzan({ pick, links, play, other }: HowToSlots) {
  return (
<div className="gh-stage">
<section className="gz top">
  {pick}

  <div className="gh-hero">
    <span className="cap">HOW TO PLAY</span>
    <Img className="lg" alt="オリポケ鉱山" name="buhin/logo_kouzan.webp" />
    <div className="ld">スロットを<wbr />回して<wbr />ブロックを<wbr />掘る<wbr />ゲームです。<b><br className="spb" />掘った<wbr />ぶんが、<wbr />そのまま<wbr />コインに<wbr />なります。</b></div>
  </div>

<div className="gh-motto"><div className="m"><Img alt="" name="buhin/pickgold_s.webp" /><div className="w">まわす</div><div className="d">スロットが<wbr />止まって<br />ピッケルが<wbr />決まります</div></div><div className="ar">▶</div><div className="m"><Img alt="" name="buhin/stone_sq.webp" /><div className="w">ほる</div><div className="d">真下の列を<wbr />削って<br />コインにします</div></div><div className="ar">▶</div><div className="m"><Img alt="" name="buhin/chestopen_sq.webp" /><div className="w">ひらく</div><div className="d">掘り切ると<wbr />宝箱が開き<br />倍率が<wbr />掛かります</div></div></div>

</section>
<div className="gz-obi o1"></div>
<section className="gz a">
<div className="gh-ch"><b>GAME FLOW</b></div>
<div className="gh-mini">1回引いたときの流れ</div>
  <div className="gh-lead">1回引くと、<wbr />スロットが<b><wbr />5回</b>まわります。<br className="spb" />あとは自動で<wbr />進みますので、<br className="spb" />押したあとは<wbr />見ているだけで<wbr />終わります。</div>
  <div className="gh-steps">
<div className="gh-step"><div className="in">
      <span className="no">STEP 1</span>
      <h4>スロットが止まる</h4>
      <p>スロットが<wbr />回って<wbr />止まります。<br className="spb" />止まった<b><wbr />ピッケルが、<wbr />その真下の<wbr />列を<wbr />削ります</b>。<br className="spb" />ピッケルに<wbr />書かれている<wbr />数字が、<wbr />1回で削れる<wbr />回数です。</p>
      <Img alt="スロットが止まったところ" name="kouzan_s1.webp" />
      <div className="fig">▲ スロットが<wbr />止まった<wbr />ところ</div>
    </div></div>
<div className="gh-step"><div className="in">
      <span className="no">STEP 2</span>
      <h4>ブロックを削る</h4>
      <p>ブロックごとに<wbr />硬さが<wbr />決まっていて、<br className="spb" />削り切ると<wbr />下のマスへ<wbr />進みます。<b><br className="spb" />削ったぶんが<wbr />コインに<wbr />なります</b>ので、<br className="spb" />下の層まで<wbr />進むほど<wbr />コインが<wbr />増えます。</p>
      <Img alt="ブロックを削っているところ" name="kouzan_s2.webp" />
      <div className="fig">▲ ブロックを<wbr />削っている<wbr />ところ</div>
    </div></div>
<div className="gh-step"><div className="in">
      <span className="no">STEP 3</span>
      <h4>掘り切ると宝箱が開く</h4>
      <p>列を<b>一番<wbr />下まで<wbr />掘り切ると、<wbr />その列の<wbr />宝箱が<wbr />開きます</b>。<br className="spb" />宝箱の<wbr />倍率が、<wbr />それまでに<wbr />貯めた<wbr />コインに<wbr />掛かります。<br className="spb" />5回まわり<wbr />終わると、<br className="spb" />出たコインに<wbr />応じた<wbr />カードが<wbr />当たります。</p>
      <Img alt="宝箱が開いたところ" name="kouzan_s3.webp" />
      <div className="fig">▲ 宝箱が<wbr />開いたところ</div>
    </div></div>
  </div>

<div className="gh-ch"><b>THE BOARD</b></div>
<div className="gh-mini">画面の見方</div>
  <div className="gh-big"><div className="in">
    <Img alt="オリポケ鉱山の盤面" name="kouzan_s1.webp" />
    <div className="fig">▲ 上が<wbr />スロット、<wbr />真ん中が掘る<wbr />盤、<wbr />右が<wbr />目盛りです</div>
  </div></div>
  <div className="gh-tips">
    <div className="t"><span className="n">1</span><span className="x"><b>上の<wbr />横5列・縦3段</b>が<wbr />スロットです。<wbr />止まった<wbr />ピッケルが、<wbr />そのまま<wbr />真下の列を<wbr />削ります。</span></div>
    <div className="t"><span className="n">2</span><span className="x"><b>真ん中</b>が掘る<wbr />盤です。<wbr />上から順に<wbr />硬くなり、<wbr />下の層ほど<wbr />コインが<wbr />大きくなります。</span></div>
    <div className="t"><span className="n">3</span><span className="x"><b>一番下の列</b>が<wbr />宝箱です。<wbr />掘り切った<wbr />列の<wbr />宝箱だけが<wbr />開きます。</span></div>
    <div className="t"><span className="n">4</span><span className="x"><b>右の<wbr />目盛り</b>で、<wbr />いまどの<wbr />段まで<wbr />届いているかが<wbr />分かります。</span></div>
  </div>

<div className="gh-ch"><b>PICKAXE</b></div>
<div className="gh-mini">ピッケル</div>
  <div className="gh-lead">ピッケルは<wbr />5種類<wbr />ございます。<b><br className="spb" />数字が大きい<wbr />ものほど、<wbr />深くまで<wbr />削れます。</b></div>
  <div className="gh-zukan">
<div className="z"><Img alt="" name="buhin/pickwood_s.webp" /><div className="n">木</div><div className="v">1<small>回</small></div></div>
<div className="z"><Img alt="" name="buhin/pickiron_s.webp" /><div className="n">鉄</div><div className="v">2<small>回</small></div></div>
<div className="z"><Img alt="" name="buhin/pickgold_s.webp" /><div className="n">金</div><div className="v">3<small>回</small></div></div>
<div className="z"><Img alt="" name="buhin/pick_dia_s.webp" /><div className="n">ダイヤ</div><div className="v">5<small>回</small></div></div>
<div className="z"><Img alt="" name="buhin/pick_obs_s.webp" /><div className="n">黒曜石</div><div className="v">7<small>回</small></div></div>
  </div>

<div className="gh-ch"><b>ITEMS</b></div>
<div className="gh-mini">そのほかのアイテム</div>
  <div className="gh-items">
<div className="i"><Img alt="" name="buhin/i_star.webp" /><div className="x"><div className="n">スター</div><div className="d">スピン中に<wbr />止まると、<wbr />1個に<wbr />つきスピンが<b><wbr />1回増えます</b>。</div></div></div>
<div className="i"><Img alt="" name="buhin/i_book.webp" /><div className="x"><div className="n">強化の書</div><div className="d">同じ列の<wbr />ピッケルの<wbr />うち、<b><wbr />ダイヤ<wbr />（5回）より<wbr />弱いもの</b>を<wbr />ダイヤにします。</div></div></div>
<div className="i"><Img alt="" name="buhin/i_goldbook.webp" /><div className="x"><div className="n">超強化の書</div><div className="d">同じ列の<wbr />ピッケルを、<wbr />すべて<b>黒曜石<wbr />（7回）</b>に<wbr />します。</div></div></div>
<div className="i"><Img alt="" name="buhin/i_tnt.webp" /><div className="x"><div className="n">ダイナマイト</div><div className="d">ピッケルの<wbr />あとに<wbr />落ちて、<b><wbr />まわり3×3マス</b>を<wbr />2回ぶん<wbr />削ります。</div></div></div>
<div className="i"><Img alt="" name="buhin/i_fuku.webp" /><div className="x"><div className="n">ふくまるの犬かき</div><div className="d">いちばん詰まっている<wbr />列を、<b><wbr />一番下まで</b><wbr />掘り抜きます（<wbr />その列の<wbr />宝箱が1つ<wbr />開きます）。</div></div></div>
<div className="i"><Img alt="" name="buhin/i_orika.webp" /><div className="x"><div className="n">オリカの呼び込み</div><div className="d">まるごと<wbr />砕いたときに<b><wbr />いちばんコインに<wbr />なる鉱石</b>を<wbr />1種類、<wbr />呼び集めて<wbr />砕きます（<wbr />「?」は<wbr />呼べません）。</div></div></div>
<div className="i"><Img alt="" name="buhin/i_zou.webp" /><div className="x"><div className="n">ポケゾウタックル</div><div className="d">ブロックが<wbr />いちばん多く<wbr />残っている、となり合う<b><wbr />2段を<wbr />横一面</b>に、<b><wbr />5回ぶん</b><wbr />削ります。</div></div></div>
  </div>

</section>
<div className="gz-obi o2"></div>
<section className="gz b">
<div className="gh-ch"><b>BLOCKS</b></div>
<div className="gh-mini">ブロックの硬さ</div>
  <div className="gh-lead">数字は、<wbr />削り切るまでに<wbr />必要な<wbr />回数です。<b><br className="spb" />下の層にある<wbr />ブロックほど<wbr />硬く</b>、<br className="spb" />そのぶん<wbr />コインも<wbr />多くなります。</div>
  <div className="gh-zukan b4">
<div className="z"><Img alt="" name="buhin/pebble_sq.webp" /><div className="n">土</div><div className="v">1<small></small></div></div>
<div className="z"><Img alt="" name="buhin/stone_sq.webp" /><div className="n">石</div><div className="v">2<small></small></div></div>
<div className="z"><Img alt="" name="buhin/ruby_sq.webp" /><div className="n">ルビー</div><div className="v">4<small></small></div></div>
<div className="z"><Img alt="" name="buhin/gold_sq.webp" /><div className="n">金</div><div className="v">5<small></small></div></div>
<div className="z"><Img alt="" name="buhin/dia_sq.webp" /><div className="n">ダイヤ</div><div className="v">6<small></small></div></div>
<div className="z"><Img alt="" name="buhin/obs_sq.webp" /><div className="n">黒曜石</div><div className="v">7<small></small></div></div>
<div className="z"><Img alt="" name="buhin/bomb_sq.webp" /><div className="n">爆発鉱石</div><div className="v">2<small></small></div></div>
<div className="z"><Img alt="" name="buhin/q_sq.webp" /><div className="n">？</div><div className="v">4<small></small></div></div>
  </div>
  <div className="gh-lead" style={{ margin: "11px 0 0" } as CSSProperties}>
    <b>爆発鉱石</b>を<wbr />削り切ると、<wbr />まわりの<wbr />ブロックも<wbr />一緒に<wbr />壊れます。<b><br className="spb" />？</b>は、<wbr />削るまで<wbr />中身が<wbr />分かりません。
  </div>

<div className="gh-ch"><b>TREASURE</b></div>
<div className="gh-mini">宝箱の倍率</div>
  <div className="gh-mult">
    <Img alt="開いた宝箱" name="buhin/chestopen_sq.webp" />
    <div className="tx">宝箱の<wbr />倍率は、<b><wbr />その回に<wbr />貯めた<wbr />コインに<wbr />掛かります。</b><br />
    倍率は宝箱の<wbr />色で<wbr />分かれていて、<b><wbr />赤に近いもの<wbr />ほど<wbr />大きくなります。</b><wbr />数字は、<wbr />開くまで<wbr />出ません。</div>
  </div>
  <div className="gh-chips">
    <span>×2</span><span>×3</span><span>×4</span><span>×5</span><span>×6</span>
    <span>×7</span><span>×8</span><span>×9</span><span className="hot">×10</span>
  </div>
  <div className="gh-lead" style={{ margin: "12px 0 10px" } as CSSProperties}><b>2つ以上<wbr />開いた<wbr />ときは、<wbr />掛け算に<wbr />なります。</b></div>
  <div className="gh-fml">
    <div className="u"><Img alt="" name="buhin/chestopen_sq.webp" /><span>×2</span></div>
    <div className="op">×</div>
    <div className="u"><Img alt="" name="buhin/chestopen_sq.webp" /><span>×3</span></div>
    <div className="eq">=</div>
    <div className="rs">×6</div>
  </div>

<div className="gh-ch"><b>DIGGING</b></div>
<div className="gh-mini">掘り進み方</div><div className="gh-jn"><div className="in"><span className="no">はじめ</span><div className="tx"><div className="k">上の層をはがす</div><div className="d">土や石はすぐ<wbr />割れます。<wbr />ここは<b><wbr />コインが<wbr />小さい</b>ので、<wbr />まだ目盛りは<wbr />動きません。</div></div></div><div className="in"><span className="no">なかば</span><div className="tx"><div className="k">鉱石の層に入る</div><div className="d">ルビーや金が<wbr />出てきます。<b><wbr />1マスで<wbr />増える<wbr />コインが<wbr />一気に<wbr />大きく</b>なり、<wbr />目盛りが<wbr />上がり始めます。</div></div></div><div className="in"><span className="no">おわり</span><div className="tx"><div className="k">掘り切って宝箱</div><div className="d">一番下まで<wbr />届くと宝箱が<wbr />開きます。<b><wbr />倍率が<wbr />掛かるのは<wbr />ここだけ</b>ですので、<wbr />掘り切れた<wbr />列の数が<wbr />そのまま<wbr />効きます。</div></div></div></div>

</section>
<div className="gz-obi o3"></div>
<section className="gz c">
<div className="gh-ch"><b>PRIZE LADDER</b></div>
<div className="gh-mini">右の目盛りの見方</div>
  <div className="gh-lead">画面の右の<wbr />目盛りで、<br className="spb" />いまどの<wbr />段まで<wbr />届いているかが<wbr />分かります。<b><br className="spb" />上の段まで<wbr />届くほど、<wbr />当たる<wbr />カードが<wbr />高くなります。</b></div>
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
    <li><b>当たりは、<wbr />プレイを<wbr />押した時点で<wbr />決まって<wbr />おります。</b><wbr />盤や<wbr />スロットは、<wbr />その結果に<wbr />合わせて<wbr />動いているだけですので、<wbr />途中で操作を<wbr />しても結果は<wbr />変わりません。</li>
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
