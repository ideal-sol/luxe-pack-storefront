import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BRAND_FILE_COUNT = 134;
export const POKEZOU_BRAND_VERSION = "sha256-9780b2265ceb442cfec5dae0713c50f30387bec3223b4046ed54f4fcea47bc45";
export const SERIES_BRAND_VERSION = "sha256-a43faa769f2abfb4903f6f99182ecc2fe741376b28388582444aec02ff9646ae";
// ゲームオリパのデザイン（2026-12-23。2026-12-24 に JPEG 23点を WebP へ変換）の絵。61点の内容をまとめて固定する。
const isGameImage = (path) => path.startsWith("game/") && !isHyoryuImage(path);
export const GAME_BRAND_VERSION = "sha256-bb28481821da9657882fdc141321d632de59467120cdf2e1a936cd660d94d766";
// 氷竜の塔（2026-12-26）の絵。前からある61点の置き場所は変えず、新しい分だけを新しい版に置く。
const isHyoryuImage = (path) => /^game\/(?:(?:asobi\/|buhin\/logo_)?hyoryu|buhin\/h_)/.test(path);
export const HYORYU_IMAGES_SHA256 = "2658f678a393746e676311e4ec6935d0db4a23c4a36bae5bf9c321606c785d31";
export const GAME_IMAGES_SHA256 = "bced763abc5ff619686c489865d757b8e6e60a9ca1a3068535fb3d750c55b0e6";
const NEW_SERIES_IMAGE_PATHS = new Map([
  ["effects/battle_hiza.webp", "2769f5d4aa40a5690906a8dd831307cb7b8a1049f46e1ca950e7b136aca01377"],
  ["effects/battle_shogeki.webp", "2d6f3b0e689d4cba6b52728c560cc344bb0137d34229634b5a1fae80da29ea14"],
  ["effects/battle_sukedachi.webp", "29894d19583e23632a9fc7a33c7ccb6d2553d753c1a98bf8717f5ba0e7d669aa"],
  ["effects/battle_taiketsu.webp", "f383e5b1494020f6516637efcc638b77b01141ad5009056708ece010c9a8c4ee"],
  ["effects/battle_tatsu.webp", "4553aab4fb0d60307c92e62e715e963b0819c9c047101bc6a37448ffdc592b1c"],
  ["effects/iseki_cutin.webp", "6d48275b3fd9a690080dad2bebecd9d35f9f601bef165f3eab624f8337d6c37e"],
  ["effects/iseki_kokuchi.webp", "516186e78eb4006a0598924ecf5c5c4c6bd229b60844ea9ded8d173813ba8d0a"],
  ["effects/iseki_mamorigami.webp", "6ac7eb114e7836548764e7c8613bffb24990e5da4bad22d7be9ae0f0bf5ac4ff"],
  ["effects/iseki_tobira.webp", "0e4cf793c572450aee4b8734a409e279a16253a416ad28512b219efe0852d5a6"],
  ["effects/iseki_tsujo.webp", "ff2b2734c0963f50582a4fa0e025d978cdf946523571b1c9bd3b6fa0a9ff686e"],
  ["effects/orika_cardmau.webp", "ded3583d043fbd97dc5e412b1dfa1022f8ac253e7beea21a50d83b7df85530db"],
  ["effects/orika_daremo.webp", "0366c570cd5b77d6f5e3f51bcaafe38bcb091894f01445aabd39362712113f36"],
  ["effects/orika_gyoretsu.webp", "4735d9ebebc219e7c274993d217296f6e121b27c6725c36ec04d280592f2f572"],
  ["effects/orika_hitori.webp", "a311cb87dae7a4b07d606331c13eba2b019d5ead8b2eea2303a666e1e0954045"],
  ["effects/orika_niji.webp", "37eb4ea967c87430abcbee95cbc4bb159d3eca4d20b4ca1910341a401bf05b38"],
]);
export const CARD_BRAND_VERSION = "sha256-20f54ff39b4ae5e8d9a7272494fd9914df0f8835d780729f22ca1a3006566ac3";
export const EFFECT_IMAGE_PATHS = new Map([
  ["effects/pokezou_bench1.webp", "ce84a1a32896fac40632e39371060b26d1801797deb1096cf5c7153a370f4734"],
  ["effects/pokezou_bench2.webp", "4056ab30a2b1571ac2197bd12edbd462f84838af07ed1fc00d593605edf78268"],
  ["effects/pokezou_nawatobi.webp", "d842c5f59ff3d9a4a0ba2502672571de33603e4799f8b060930fae21313b157c"],
  ["effects/pokezou_ramen.webp", "41c9a416fd697d39b68b6c1631827a54a27844559743a57b680a92f92f07e16e"],
  ["effects/pokezou_running.webp", "f8b67381219e919fd5234285fc8171b3be25dce40b749cad076a61e9c8db0541"],
]);
export const EXISTING_BRAND_VERSION = "sha256-5d603bd6eab81d6ddca776af3a5a875a9c4840859e1f57c054047f29f081df63";
export const PRE_REGISTER_BRAND_VERSION = "sha256-6f32debad818f4907f5eb1593c8a7a0e31b2cc2edfb2f1f7f1d9f813f1e89c5d";
export const PRE_REGISTER_IMAGE_PATHS = new Set(["sd_orika_touroku.webp", "sd_pokezou_coin.webp"]);
export const PAYMENT_IMAGE_PATHS = new Map([
  ["payments/netridecash-logo.png", "e9726a4fcd722a5f2c7cc6c6f6a8da9ff317cd0ba2163b856ce4890a8e518e4e"],
  ["payments/paidy-logo.png", "2cd8cacd72b05f09ea9329e23dc4775b34d0bf9bab5621fd88ceae181c49f203"],
]);
export const PAYMENT_BRAND_VERSION = "sha256-e14476bb46508a7f82edab331cda7fb1b3071bda8dc63b4be693466d7ab92d12";
// トップ「ご利用の流れ」STEP3・4 のキャラクター（デザイン 2026-10-28）。
export const FLOW_STEP_IMAGE_PATHS = new Map([
  ["sd_fukumaru_gacha.webp", "18e76d196e42beec23e014861ed4cb21f928fb858cdc46e1021841bbc45889c2"],
  ["sd_orika_uketoru.webp", "a69095600fc389570ce8d9156eab2a86cd8e85da28bf70168a488834dea9a164"],
]);
export const FLOW_STEP_BRAND_VERSION = "sha256-3370b6a58282ca0d0f194c561f0ad8c07eded773629742953afbd169b28befd0";
export const CARD_BRAND_IMAGE_PATHS = new Map([
  ["payments/card-amex.png", "c2114ac283be6cf5db08c4ac94fa6e5d8441a17f7dc44b19238ad24308b5ca46"],
  ["payments/card-diners.png", "5a2ad4f7ffa380dfcd55535fc64dedcf3e27464b99e42c32ec3b4e04266189c6"],
  ["payments/card-discover.png", "600725ef14e9bf671fc6bda251828da8f202af707dd81ffddb6db2b356c13a13"],
  ["payments/card-jcb.png", "05bf91c6f813872e1a2421391a4e52f547740dc17be651f8e0da19212f1177c0"],
  ["payments/card-mastercard.png", "4f2e8e3bf01214b211fcb37bd1b9af85fb77c2695679267c56a95196ba6edb94"],
  ["payments/card-visa.png", "bc7a2623569e3415b690d76891d8f3bc91c87c0b7332f60a5720769f432561d1"],
]);
export const manifestPath = "src/lib/brand-assets.manifest.json";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const types = { ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

function filesIn(root, prefix = "") {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return filesIn(root, path);
    if (!entry.isFile()) throw new Error(`Not a regular Brand file: ${path}`);
    return [path];
  }).sort();
}

function contentType(path, bytes) {
  const extension = extname(path);
  const valid = {
    ".jpg": bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])),
    ".png": bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    ".ico": bytes.subarray(0, 4).equals(Buffer.from([0, 0, 1, 0])),
    ".webp": bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
    ".svg": /<svg[\s>]/.test(bytes.toString("utf8")),
  };
  if (!types[extension] || !valid[extension]) throw new Error(`Invalid Brand MIME: ${path}`);
  return types[extension];
}

export function generateBrandManifest(root = "public/brand") {
  const paths = filesIn(root);
  if (paths.length !== BRAND_FILE_COUNT) throw new Error(`Expected exactly ${BRAND_FILE_COUNT} Brand files, got ${paths.length}`);
  const entries = paths.map((relative_path) => {
    if (!relative_path.split("/").every((part) => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part))) throw new Error(`Unsafe Brand path: ${relative_path}`);
    const bytes = readFileSync(join(root, relative_path));
    return { relative_path, content_type: contentType(relative_path, bytes), byte_size: bytes.length, sha256: digest(bytes) };
  });
  const gameImages = entries.filter(entry => isGameImage(entry.relative_path));
  const hyoryuImages = entries.filter(entry => isHyoryuImage(entry.relative_path));
  const gamePrior = entries.filter(entry => !isHyoryuImage(entry.relative_path));
  const seriesPrior = gamePrior.filter(entry => !isGameImage(entry.relative_path));
  const effectPrior = seriesPrior.filter(entry => !NEW_SERIES_IMAGE_PATHS.has(entry.relative_path));
  const cardPrior = effectPrior.filter(entry => !EFFECT_IMAGE_PATHS.has(entry.relative_path));
  const flowPrior = cardPrior.filter(entry => !CARD_BRAND_IMAGE_PATHS.has(entry.relative_path));
  const paymentPrior = flowPrior.filter(entry => !FLOW_STEP_IMAGE_PATHS.has(entry.relative_path));
  const prior = paymentPrior.filter(entry => !PAYMENT_IMAGE_PATHS.has(entry.relative_path));
  const existing = prior.filter((entry) => !PRE_REGISTER_IMAGE_PATHS.has(entry.relative_path));
  const existingVersion = `sha256-${digest(JSON.stringify(existing))}`;
  if (existing.length !== 23 || existingVersion !== EXISTING_BRAND_VERSION) {
    throw new Error("Existing Brand assets changed; allocate a new immutable asset version");
  }
  if (prior.length !== 25 || `sha256-${digest(JSON.stringify(prior))}` !== PRE_REGISTER_BRAND_VERSION) {
    throw new Error("Existing pre-registration Brand assets changed; allocate a new immutable asset version");
  }
  for (const [path, sha] of PAYMENT_IMAGE_PATHS) {
    if (entries.find(entry => entry.relative_path === path)?.sha256 !== sha) throw new Error(`Supplied Payment logo changed: ${path}`);
  }
  if (paymentPrior.length !== 27 || `sha256-${digest(JSON.stringify(paymentPrior))}` !== PAYMENT_BRAND_VERSION) {
    throw new Error("Existing payment Brand assets changed; allocate a new immutable asset version");
  }
  for (const [path, sha] of FLOW_STEP_IMAGE_PATHS) {
    if (entries.find(entry => entry.relative_path === path)?.sha256 !== sha) throw new Error(`Flow step image changed: ${path}`);
  }
  if (flowPrior.length !== 29 || `sha256-${digest(JSON.stringify(flowPrior))}` !== FLOW_STEP_BRAND_VERSION) {
    throw new Error("Existing flow step Brand assets changed; allocate a new immutable asset version");
  }
  for (const [path, sha] of CARD_BRAND_IMAGE_PATHS) {
    if (entries.find(entry => entry.relative_path === path)?.sha256 !== sha) throw new Error(`Supplied card brand logo changed: ${path}`);
  }
  const version = `sha256-${digest(JSON.stringify(entries))}`;
  if (cardPrior.length !== 35 || `sha256-${digest(JSON.stringify(cardPrior))}` !== CARD_BRAND_VERSION) {
    throw new Error("Existing card brand assets changed; allocate a new immutable asset version");
  }
  for (const [path, sha] of [...EFFECT_IMAGE_PATHS, ...NEW_SERIES_IMAGE_PATHS]) {
    if (entries.find(entry => entry.relative_path === path)?.sha256 !== sha) throw new Error(`Effect image changed: ${path}`);
  }
  if (effectPrior.length !== 40 || `sha256-${digest(JSON.stringify(effectPrior))}` !== POKEZOU_BRAND_VERSION) {
    throw new Error("Existing effect assets changed; allocate a new immutable asset version");
  }
  if (seriesPrior.length !== 55 || `sha256-${digest(JSON.stringify(seriesPrior))}` !== SERIES_BRAND_VERSION) {
    throw new Error("Existing effect series assets changed; allocate a new immutable asset version");
  }
  if (gameImages.length !== 61 || digest(JSON.stringify(gameImages)) !== GAME_IMAGES_SHA256) {
    throw new Error("Game design image changed; allocate a new immutable asset version");
  }
  if (gamePrior.length !== 116 || `sha256-${digest(JSON.stringify(gamePrior))}` !== GAME_BRAND_VERSION) {
    throw new Error("Existing game assets changed; allocate a new immutable asset version");
  }
  if (hyoryuImages.length !== 18 || digest(JSON.stringify(hyoryuImages)) !== HYORYU_IMAGES_SHA256) {
    throw new Error("Hyoryu game image changed; allocate a new immutable asset version");
  }
  return {
    schema_version: 1,
    version,
    files: entries.map((entry) => {
      const path = entry.relative_path;
      const assetVersion = isHyoryuImage(path) ? version
        : isGameImage(path) ? GAME_BRAND_VERSION
        : NEW_SERIES_IMAGE_PATHS.has(path) ? SERIES_BRAND_VERSION
        : EFFECT_IMAGE_PATHS.has(path) ? POKEZOU_BRAND_VERSION
        : CARD_BRAND_IMAGE_PATHS.has(path) ? CARD_BRAND_VERSION
        : FLOW_STEP_IMAGE_PATHS.has(path) ? FLOW_STEP_BRAND_VERSION
        : PAYMENT_IMAGE_PATHS.has(path) ? PAYMENT_BRAND_VERSION
        : PRE_REGISTER_IMAGE_PATHS.has(path) ? PRE_REGISTER_BRAND_VERSION : EXISTING_BRAND_VERSION;
      return { ...entry, object_key: `static-assets/brand/${assetVersion}/${path}` };
    }),
  };
}

export function serializeBrandManifest(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function verifyBrandManifest(manifest, root = "public/brand") {
  if (manifest.files?.length !== BRAND_FILE_COUNT) throw new Error(`Expected ${BRAND_FILE_COUNT} manifest entries`);
  for (const field of ["relative_path", "object_key"]) {
    if (new Set(manifest.files.map((entry) => entry[field])).size !== BRAND_FILE_COUNT) throw new Error(`Duplicate ${field}`);
  }
  if (serializeBrandManifest(manifest) !== serializeBrandManifest(generateBrandManifest(root))) {
    throw new Error("Brand manifest differs from source (path, key, version, MIME, size or SHA-256)");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  if (mode === "--write") writeFileSync(manifestPath, serializeBrandManifest(generateBrandManifest()));
  else if (mode !== "--check") throw new Error("Usage: node scripts/brand-assets.mjs --write|--check");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  verifyBrandManifest(manifest);
  if (readFileSync(manifestPath, "utf8") !== serializeBrandManifest(manifest)) throw new Error("Non-canonical manifest serialization");
  console.log(`Brand manifest: PASS (${manifest.files.length} files; ${manifest.version})`);
}
