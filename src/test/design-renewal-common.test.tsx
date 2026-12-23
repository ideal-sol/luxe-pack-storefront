import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageTitle } from "@/components/common/page-title";

/** デザインリニューアル 段階1（共通部分）。見出し・名称の決まりを固定する。 */
describe("design renewal: page heading", () => {
  it("renders the plain heading with the short bar and no banner decoration by default", () => {
    const view = render(<PageTitle description="説明文" title="コイン履歴" />);
    expect(screen.getByRole("heading", { level: 1, name: "コイン履歴" })).toHaveClass("page-title__heading");
    expect(view.container.querySelector(".page-title__bar")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("説明文")).toHaveClass("page-title__description");
    expect(view.container.querySelector(".page-title--banner")).toBeNull();
    expect(view.container.querySelector(".page-title__layer, .page-title__wave")).toBeNull();
  });

  it("omits the description element when none is given", () => {
    const view = render(<PageTitle title="マイページ" />);
    expect(view.container.querySelector(".page-title__description")).toBeNull();
  });

  it("keeps the banner only when asked for (お知らせ)", () => {
    const view = render(<PageTitle description="最新情報" title="お知らせ" variant="banner" />);
    expect(view.container.querySelector(".page-title--banner")).not.toBeNull();
    expect(view.container.querySelector(".page-title__bar")).toBeNull();
    expect(view.container.querySelector(".page-title__wave")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("heading", { level: 1, name: "お知らせ" })).toBeInTheDocument();
  });
});

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("design renewal: naming", () => {
  const root = join(process.cwd(), "src");
  // 事前登録の画面は別の枠で対象外。テストは Platform から来る文（ガチャ利用 など）を含むため対象外。
  const excluded = (path: string) => /(^|\/)(test|pre-register)(\/|$)/.test(path) || /\.test\.tsx?$/.test(path);
  const isComment = (line: string) => /^(\*|\/\/|\/\*|\{\/\*)/.test(line.trim());

  it("does not leave ガチャ / 獲得アイテム in screen copy, and has no eyebrow on PageTitle", () => {
    const found: string[] = [];
    for (const file of sourceFiles(root)) {
      const path = relative(root, file);
      if (excluded(path)) continue;
      readFileSync(file, "utf8").split("\n").forEach((line, index) => {
        if (isComment(line)) return;
        // 「このガチャで遊ぶ」は、ゲームのデザイン（2026-12-23）の文言どおり。
        const copy = /^components\/catalog\/game-(cards|how-to)\.tsx$/.test(path)
          ? line.replace(">このガチャで遊ぶ</GamePlayButton>", "></GamePlayButton>") : line;
        if (/ガチャ|獲得アイテム/.test(copy) || /<PageTitle\b[^>]*\beyebrow=/.test(line)) found.push(`${path}:${index + 1}`);
      });
    }
    expect(found).toEqual([]);
  });
});
