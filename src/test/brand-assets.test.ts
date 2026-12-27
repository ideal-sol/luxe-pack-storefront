import { brandAssetUrl, brandAssetVersion } from "@/lib/brand-assets";
import manifest from "@/lib/brand-assets.manifest.json";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it("reuses all 116 prior Brand keys and serves only the 18 Hyoryu images from the new version", () => {
  for (const file of manifest.files) {
    expect(brandAssetUrl(file.relative_path, "")).toBe(`/brand/${file.relative_path}`);
    for (const env of ["old", "new"]) {
      expect(brandAssetUrl(file.relative_path, `https://${env}.example.test/static-assets`)).toBe(`https://${env}.example.test/${file.object_key}`);
      const prereg = ["sd_orika_touroku.webp", "sd_pokezou_coin.webp"].includes(file.relative_path);
      const flow = ["sd_fukumaru_gacha.webp", "sd_orika_uketoru.webp"].includes(file.relative_path);
      const version = /^game\/(?:(?:asobi\/|buhin\/logo_)?hyoryu|buhin\/h_)/.test(file.relative_path) ? brandAssetVersion
        : file.relative_path.startsWith("game/") ? "sha256-bb28481821da9657882fdc141321d632de59467120cdf2e1a936cd660d94d766"
        : file.relative_path.startsWith("effects/pokezou_") ? "sha256-9780b2265ceb442cfec5dae0713c50f30387bec3223b4046ed54f4fcea47bc45"
        : file.relative_path.startsWith("effects/") ? "sha256-a43faa769f2abfb4903f6f99182ecc2fe741376b28388582444aec02ff9646ae"
        : file.relative_path.startsWith("payments/card-") ? "sha256-20f54ff39b4ae5e8d9a7272494fd9914df0f8835d780729f22ca1a3006566ac3"
        : flow ? "sha256-3370b6a58282ca0d0f194c561f0ad8c07eded773629742953afbd169b28befd0" : file.relative_path.startsWith("payments/")
        ? "sha256-e14476bb46508a7f82edab331cda7fb1b3071bda8dc63b4be693466d7ab92d12" : prereg
        ? "sha256-6f32debad818f4907f5eb1593c8a7a0e31b2cc2edfb2f1f7f1d9f813f1e89c5d"
        : "sha256-5d603bd6eab81d6ddca776af3a5a875a9c4840859e1f57c054047f29f081df63";
      expect(file.object_key).toBe(`static-assets/brand/${version}/${file.relative_path}`);
    }
  }
});
it.each(["http://cdn.example.test/static-assets", "https://cdn.example.test", "https://evil.test@cdn.example.test/static-assets", "https://cdn.example.test/static-assets/../admin"])("keeps retained local Brand for malformed base %s", (base) => {
  expect(brandAssetUrl("logo.webp", base)).toBe("/brand/logo.webp");
});
it("rejects paths not present in the manifest", () => {
  expect(() => brandAssetUrl("../logo.webp")).toThrow();
  expect(() => brandAssetUrl("https://evil.example/logo.webp")).toThrow();
});
it("switches favicon, Apple and PWA icons while preserving the app-name condition", async () => {
  vi.stubEnv("NEXT_PUBLIC_STATIC_ASSET_BASE_URL", "https://cdn.example.test/static-assets");
  vi.stubEnv("NEXT_PUBLIC_APP_NAME", "オリポケ");
  vi.resetModules();
  const { brandIcons, usesBrandIcons } = await import("@/lib/brand-icons");
  const { default: pwa } = await import("@/app/manifest");
  expect(JSON.stringify(brandIcons)).toContain(brandAssetUrl("icons/favicon.ico"));
  expect(JSON.stringify(brandIcons)).toContain(brandAssetUrl("icons/apple-touch-icon.png"));
  expect(pwa().icons).toHaveLength(3);
  for (const icon of pwa().icons!) expect(icon.src).toMatch(/^https:\/\/cdn.example.test\/static-assets\/brand\/sha256-/);
  expect(usesBrandIcons("オリポケ")).toBe(true);
  vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Other");
  expect(pwa().icons).toBeUndefined();
});
