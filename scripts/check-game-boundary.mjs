import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const paths = execFileSync("git", ["ls-files", "src"], { encoding: "utf8" }).trim().split("\n");
const host = "src/lib/game/connection.ts";
const client = "src/lib/platform/game-client.ts";
const protocol = "src/lib/game/protocol.ts";
const ui = "src/components/catalog/game-host.tsx";
for (const file of [host, client, protocol, ui, "src/components/catalog/game-pages.tsx", "src/components/catalog/game-play.tsx",
  "src/components/catalog/game-notice.tsx", "src/components/catalog/game-cards.tsx",
  "src/components/draw/draw-history-page.tsx", "src/app/game-gachas/[id]/page.tsx"]) {
  if (!paths.includes(file)) throw new Error("Missing tracked game source " + file);
}
for (const file of paths.filter(path => /\.(tsx?|jsx?)$/.test(path) && !path.startsWith("src/test/"))) {
  const code = readFileSync(file, "utf8");
  if (file !== client && code.includes("createBrowserGameClient")) throw new Error("Unexpected game client " + file);
  if (!/^src\/(lib\/(game[/-]|asset-url|platform\/game-client)|components\/(catalog\/(game-|catalog-asset|public-home|gacha-catalog)|draw\/draw-history-page)|app\/game-gachas\/)/.test(file)) continue;
  if (/localStorage|sessionStorage|document\.cookie|purchase_right|\bseed\b|Math\.random|\/api\/v2|@oripa\/storefront-testkit/.test(code) ||
      (file !== client && /\bfetch\s*\(/.test(code)) ||
      (file !== host && /postMessage|<iframe/.test(code))) throw new Error("Game boundary violation " + file);
  if (file === client && !["createBrowserGameClient(", "getGameGacha(id)", "retry: false, signal"].every(s => code.includes(s))) {
    throw new Error("Missing official game transport");
  }
  if (file === host && (!code.includes("event.source !== f.node.contentWindow") || !code.includes("event.origin !== f.origin") ||
    !code.includes('"sandbox", "allow-scripts allow-same-origin"') ||
    code.match(/postMessage\(/g)?.length !== 1 || !code.includes("postMessage(message, f.origin)"))) {
    throw new Error("Unsafe game frame");
  }
}
console.log("game-boundary: passed");
