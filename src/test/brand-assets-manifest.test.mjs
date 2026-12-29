// @vitest-environment node
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateBrandManifest, serializeBrandManifest, verifyBrandManifest, manifestPath } from "../../scripts/brand-assets.mjs";

it("checks all 134 paths, keys, MIME signatures, bytes and SHA-256 against retained files", () => {
  const text = readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(text);
  verifyBrandManifest(manifest);
  expect(manifest.files).toHaveLength(134);
  const game = manifest.files.filter(file => file.relative_path.startsWith("game/"));
  expect(game).toHaveLength(79);
  const hyoryu = game.filter(file => file.object_key.includes(manifest.version));
  expect(hyoryu).toHaveLength(18);
  expect(hyoryu.every(file => /hyoryu|\/h_/.test(file.relative_path) && file.content_type === "image/webp")).toBe(true);
  const beforeHyoryu = { ...manifest, version: "sha256-bb28481821da9657882fdc141321d632de59467120cdf2e1a936cd660d94d766", files: manifest.files.filter(file => !hyoryu.includes(file)) };
  expect(createHash("sha256").update(serializeBrandManifest(beforeHyoryu)).digest("hex"))
    .toBe("d4fe090980ccbca317bdbc9bd13e0d0b0cda227f47350f4be47dd3252237b5be");
  const series = { ...manifest, version: "sha256-a43faa769f2abfb4903f6f99182ecc2fe741376b28388582444aec02ff9646ae",
    files: manifest.files.filter(file => !game.includes(file)) };
  expect(createHash("sha256").update(serializeBrandManifest(series)).digest("hex"))
    .toBe("ad2f4c56a0181d51b2a8215a1c1f51f94674d7dc2ec4257dd44f858f9cbe8927");
  const added = manifest.files.filter(file => /^effects\/(iseki|battle|orika)_/.test(file.relative_path));
  expect(added).toHaveLength(15);
  expect(new Set(added.map(file => file.sha256)).size).toBe(15);
  const prior = {
    ...manifest,
    version: "sha256-9780b2265ceb442cfec5dae0713c50f30387bec3223b4046ed54f4fcea47bc45",
    files: series.files.filter(file => !added.includes(file)),
  };
  expect(prior.files).toHaveLength(40);
  expect(createHash("sha256").update(serializeBrandManifest(prior)).digest("hex"))
    .toBe("92d6bd71feb06652cb428e9aa1bf890120cae78fbb0db7413e3a896c0991bec9");
  const cardManifest = {
    ...manifest,
    version: "sha256-20f54ff39b4ae5e8d9a7272494fd9914df0f8835d780729f22ca1a3006566ac3",
    files: series.files.filter((file) => !file.relative_path.startsWith("effects/")),
  };
  expect(cardManifest.files).toHaveLength(35);
  expect(createHash("sha256").update(serializeBrandManifest(cardManifest)).digest("hex"))
    .toBe("e62d003d8c35c090fe7378fba24d96d4a9343a6eff850be78e8a7fc3e4cf6241");
  expect(text).toBe(serializeBrandManifest(generateBrandManifest()));
  expect(manifest.files.filter((file) => !file.relative_path.includes("/"))).toHaveLength(15);
  expect(manifest.files.filter((file) => file.relative_path.startsWith("icons/"))).toHaveLength(9);
  expect(manifest.files.filter((file) => file.relative_path.startsWith("login-bonus/"))).toHaveLength(3);
  expect(manifest.files.filter((file) => file.relative_path.startsWith("payments/"))).toHaveLength(8);
  const retained = {
    ...manifest,
    version: "sha256-3370b6a58282ca0d0f194c561f0ad8c07eded773629742953afbd169b28befd0",
    files: cardManifest.files.filter((file) => !file.relative_path.startsWith("payments/card-")),
  };
  expect(retained.files).toHaveLength(29);
  expect(createHash("sha256").update(serializeBrandManifest(retained)).digest("hex"))
    .toBe("37832caca01e1ffc37f838152c2062a8471c25ba58551fad04a0872812c290cd");
});
it.each(["relative_path", "object_key", "content_type", "byte_size", "sha256"])("rejects incorrect %s", (field) => {
  const manifest = generateBrandManifest();
  manifest.files[0][field] = manifest.files[1][field];
  if (field === "content_type") manifest.files[0][field] = "text/plain";
  expect(() => verifyBrandManifest(manifest)).toThrow();
});
it("preserves all prior immutable keys and rejects modified supplied logos or existing assets", () => {
  const root = mkdtempSync(join(tmpdir(), "brand-manifest-"));
  try {
    cpSync("public/brand", root, { recursive: true });
    const before = generateBrandManifest(root);
    const added = "sd_orika_touroku.webp";
    writeFileSync(join(root, added), Buffer.concat([readFileSync(join(root, added)), Buffer.from([0])]));
    expect(() => generateBrandManifest(root)).toThrow("Existing pre-registration Brand assets changed");
    expect(() => verifyBrandManifest(before, root)).toThrow();
    cpSync("public/brand/sd_orika_touroku.webp", join(root, added));
    const logo = "payments/paidy-logo.png";
    writeFileSync(join(root, logo), Buffer.concat([readFileSync(join(root, logo)), Buffer.from([0])]));
    expect(() => generateBrandManifest(root)).toThrow("Supplied Payment logo changed");
    cpSync(`public/brand/${logo}`, join(root, logo));
    const flow = "sd_fukumaru_gacha.webp";
    writeFileSync(join(root, flow), Buffer.concat([readFileSync(join(root, flow)), Buffer.from([0])]));
    expect(() => generateBrandManifest(root)).toThrow("Flow step image changed");
    cpSync(`public/brand/${flow}`, join(root, flow));
    const card = "payments/card-jcb.png";
    writeFileSync(join(root, card), Buffer.concat([readFileSync(join(root, card)), Buffer.from([0])]));
    expect(() => generateBrandManifest(root)).toThrow("Supplied card brand logo changed");
    cpSync(`public/brand/${card}`, join(root, card));
    writeFileSync(join(root, "mark.svg"), `${readFileSync(join(root, "mark.svg"), "utf8")}\n`);
    expect(() => generateBrandManifest(root)).toThrow("Existing Brand assets changed");
    writeFileSync(join(root, "extra.svg"), "<svg />");
    expect(() => generateBrandManifest(root)).toThrow("exactly 134");
    unlinkSync(join(root, "extra.svg"));
    writeFileSync(join(root, "mark.svg"), "wrong format");
    expect(() => generateBrandManifest(root)).toThrow("MIME");
    unlinkSync(join(root, "mark.svg"));
    expect(() => generateBrandManifest(root)).toThrow("exactly 134");
  } finally { rmSync(root, { recursive: true, force: true }); }
});
