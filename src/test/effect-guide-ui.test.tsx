import { render, screen, within } from "@testing-library/react";
import { EffectGuide } from "@/components/catalog/effect-guide";
import { EffectSeriesCard } from "@/components/catalog/effect-series-card";
import { availableEffectSeries, effectImageUrl, findEffectSeries } from "@/lib/presentation/effect-series";
import { gachaEffectGuideRoute } from "@/lib/routes/navigation";

describe("演出早見表", () => {
  it("shows the ポケゾウ編 effects, hidden top effects and note from the design", () => {
    render(<EffectGuide seriesKey="pokezou" slug="nibuichi" />);
    expect(screen.getByRole("link", { name: /オリパ詳細へ戻る/ })).toHaveAttribute("href", "/gachas/nibuichi");
    expect(screen.getByRole("heading", { name: "ポケゾウを痩せさせろ！！" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "何が始まった？" })).toBeInTheDocument();
    const effects = screen.getAllByRole("listitem").filter((item) => item.classList.contains("it"));
    expect(effects.map((item) => within(item).getByRole("img", { name: /^アツさ/ }).getAttribute("aria-label"))).toEqual([
      "アツさ 星1つ（5つ中）", "アツさ 星2つ（5つ中）", "アツさ 星3つ（5つ中）", "アツさ 星4つ（5つ中）", "アツさ 星5つ（5つ中）",
    ]);
    expect(effects[4]).toHaveClass("rb");
    expect(effectImageUrl("effects/pokezou_ramen.webp")).toBe("/brand/effects/pokezou_ramen.webp");
    expect(screen.getByRole("img", { name: "ラーメン演出" })).toHaveAttribute("src", "/brand/effects/pokezou_ramen.webp");
    expect(effectImageUrl("effects/unregistered.webp")).toBeNull();
    expect(effectImageUrl("logo.webp")).toBe("/brand/logo.webp");
    expect(screen.getByText("超激アツ")).toBeInTheDocument();
    expect(screen.getByText("プチュン演出")).toBeInTheDocument();
    expect(document.body).toHaveTextContent("※企画によって流れる動画は異なります。");
  });

  it("falls back to the first series for an unknown key and shows the four series tabs in the design order", () => {
    render(<EffectGuide seriesKey="unknown" slug="nibuichi" />);
    expect(screen.getByRole("heading", { name: "ポケゾウを痩せさせろ！！" })).toBeInTheDocument();
    const tabs = within(screen.getByRole("navigation", { name: "演出のシリーズ" })).getAllByRole("link");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["ポケゾウ編", "遺跡編", "バトル編", "オリカ編"]);
    expect(tabs[0]).toHaveAttribute("aria-current", "page");
    expect(tabs[1]).toHaveAttribute("href", "/gachas/nibuichi/effect-guide?series=iseki");
    expect(availableEffectSeries().map((entry) => entry.key)).toEqual(["pokezou", "iseki", "battle", "orika"]);
    expect(document.querySelector(".ens-stage")).toHaveAttribute("class", "ens-stage");
  });

  it.each([
    ["iseki", "遺跡探検", "そのあと何が起きた？", "守り神演出", "鉄板演出！？"],
    ["battle", "バトル開始！！", "どこまで戦えた？", "赤い衝撃演出", "全員集合！？"],
    ["orika", "オリカに呼び込ませろ！！", "どれだけ集まった？", "虹の光があふれる", "アイドルデビュー！？"],
  ])("shows the %s series from the design with its own colors and heading", (key, title, heading, top, secret) => {
    render(<EffectGuide seriesKey={key} slug="nibuichi" />);
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    expect(document.querySelector(".ens-stage")).toHaveClass("ens-stage", key);
    const effects = within(document.querySelector("ol.ens") as HTMLElement).getAllByRole("listitem");
    expect(effects).toHaveLength(5);
    expect(effects[4]).toHaveClass("rb");
    expect(effects[4]).toHaveTextContent(top);
    expect(screen.getByText(secret)).toBeInTheDocument();
    expect(document.body).toHaveTextContent("※企画によって流れる動画は異なります。");
    expect(document.querySelector(".ens-pick .on")).toHaveAttribute("href", `/gachas/nibuichi/effect-guide?series=${key}`);
    expect(effectImageUrl(`effects/${key}_unregistered.webp`)).toBeNull();
  });

  it.each([
    ["pokezou", ["ramen", "running", "nawatobi", "bench1", "bench2"]],
    ["iseki", ["tsujo", "cutin", "kokuchi", "tobira", "mamorigami"]],
    ["battle", ["hiza", "tatsu", "taiketsu", "sukedachi", "shogeki"]],
    ["orika", ["daremo", "hitori", "gyoretsu", "cardmau", "niji"]],
  ] as const)("renders all five registered %s images in order", (key, names) => {
    render(<EffectGuide seriesKey={key} slug="nibuichi" />);
    const paths = names.map(name => `effects/${key}_${name}.webp`);
    expect(paths.map(effectImageUrl)).toEqual(paths.map(path => `/brand/${path}`));
    expect(Array.from(document.querySelectorAll("ol.ens img"), img => img.getAttribute("src")))
      .toEqual(paths.map(path => `/brand/${path}`));
  });

  it("links the detail entrance to the guide with the series selected, and hides it when unset or unknown", () => {
    const { container, rerender } = render(<EffectSeriesCard seriesKey="pokezou" slug="nibuichi" />);
    const card = screen.getByRole("link", { name: /この企画で流れる演出/ });
    expect(card).toHaveAttribute("href", "/gachas/nibuichi/effect-guide?series=pokezou");
    expect(card).toHaveTextContent("ポケゾウを痩せさせろ！！");
    rerender(<EffectSeriesCard seriesKey="iseki" slug="nibuichi" />);
    expect(screen.getByRole("link", { name: /この企画で流れる演出/ })).toHaveAttribute("href", "/gachas/nibuichi/effect-guide?series=iseki");
    expect(screen.getByRole("link", { name: /この企画で流れる演出/ })).toHaveTextContent("遺跡探検");
    for (const key of [null, undefined, "", "unknown"]) {
      rerender(<EffectSeriesCard seriesKey={key} slug="nibuichi" />);
      expect(container).toBeEmptyDOMElement();
    }
    expect(findEffectSeries("orika")?.title).toBe("オリカに呼び込ませろ！！");
    expect(gachaEffectGuideRoute("a b")).toBe("/gachas/a%20b/effect-guide");
  });
});
