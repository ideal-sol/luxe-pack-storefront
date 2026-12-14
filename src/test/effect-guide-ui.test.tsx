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

  it("falls back to the first series for an unknown key and hides tabs while only one series has content", () => {
    render(<EffectGuide seriesKey="unknown" slug="nibuichi" />);
    expect(screen.getByRole("heading", { name: "ポケゾウを痩せさせろ！！" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "演出のシリーズ" })).toBeNull();
    expect(availableEffectSeries().map((entry) => entry.key)).toEqual(["pokezou"]);
  });

  it("links the detail entrance to the guide with the series selected, and hides it when unset or unknown", () => {
    const { container, rerender } = render(<EffectSeriesCard seriesKey="pokezou" slug="nibuichi" />);
    const card = screen.getByRole("link", { name: /この企画で流れる演出/ });
    expect(card).toHaveAttribute("href", "/gachas/nibuichi/effect-guide?series=pokezou");
    expect(card).toHaveTextContent("ポケゾウを痩せさせろ！！");
    for (const key of [null, undefined, "", "iseki", "unknown"]) {
      rerender(<EffectSeriesCard seriesKey={key} slug="nibuichi" />);
      expect(container).toBeEmptyDOMElement();
    }
    expect(findEffectSeries("iseki")).toBeNull();
    expect(gachaEffectGuideRoute("a b")).toBe("/gachas/a%20b/effect-guide");
  });
});
