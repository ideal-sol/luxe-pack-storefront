/**
 * 管理画面の「重要事項」（ただの文字）を、見出し・注意の枠・表に分ける。HTML は使えない（画面にはすべて文字として出す）。
 *
 *   【見出し】        いちばん上の赤い帯
 *   ■ 見出し          章の見出し
 *   ・文              注意の枠の中の1項目
 *   ＞文              枠で囲んだ計算式（続けて書いた行は同じ枠に入る）
 *   ｜項目｜内容      表の1行（｜項目｜内容｜2行目｜… で改行）
 *   **文字**          太字
 *
 * 記号を使っていない文章は、そのまま段落として出る。
 */
export type NoticeBlock =
  | { readonly type: "banner" | "heading" | "paragraph"; readonly text: string }
  | { readonly type: "formula" | "list"; readonly items: readonly string[] }
  | { readonly type: "table"; readonly rows: readonly { readonly name: string; readonly lines: readonly string[] }[] };

export function parseGameNotice(source: string): NoticeBlock[] {
  const blocks: NoticeBlock[] = [];
  const append = (type: "formula" | "list", item: string) => {
    const last = blocks.at(-1);
    if (last?.type === type) blocks[blocks.length - 1] = { type, items: [...last.items, item] };
    else blocks.push({ type, items: [item] });
  };
  for (const raw of source.split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^【.+】/.test(line) && blocks.length === 0) blocks.push({ type: "banner", text: line });
    else if (line.startsWith("■")) blocks.push({ type: "heading", text: line.slice(1).trim() });
    else if (line.startsWith("・")) append("list", line.slice(1).trim());
    else if (/^[＞>]/.test(line)) append("formula", line.slice(1).trim());
    else if (/^[｜|].+[｜|]/.test(line)) {
      const [name = "", ...lines] = line.replace(/^[｜|]/, "").split(/[｜|]/).map((cell) => cell.trim());
      const row = { name, lines: lines.filter(Boolean) };
      const last = blocks.at(-1);
      if (last?.type === "table") blocks[blocks.length - 1] = { type: "table", rows: [...last.rows, row] };
      else blocks.push({ type: "table", rows: [row] });
    } else blocks.push({ type: "paragraph", text: line });
  }
  return blocks;
}

/** **太字** を分ける。奇数番目が太字。閉じていない記号はそのまま文字として残す。 */
export function splitEmphasis(text: string): { readonly bold: boolean; readonly text: string }[] {
  return text.split(/\*\*(.+?)\*\*/).map((part, index) => ({ bold: index % 2 === 1, text: part })).filter((part) => part.text !== "");
}
