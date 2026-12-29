import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { approvedSource, authorize, checkRuns, validateProvenance } from "../../scripts/production-provenance.mjs";

const expectedPlatformRuntimeSha = "deeea7237e3c4a5668753297c9992d37d4af3970"; // #821 squash
// Verify independently against the protected squash of Platform Authority PR #822.
const expectedPlatformAuthorityMergeSha = "403c6ade147a321c279ab4ab168a5ed78c97bf68";

let root;
let authority;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "alpha64-production-provenance-"));
  authority = structuredClone(approvedSource);
  for (const file of ["vendor/oripa/GAMECAT-20261219"]) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    cpSync(file, join(root, file), { recursive: true });
  }
  const client = "file:vendor/oripa/GAMECAT-20261219/oripa-storefront-client-2.0.0-alpha.64.tgz";
  const testkit = "file:vendor/oripa/GAMECAT-20261219/oripa-storefront-testkit-2.0.0-alpha.64.tgz";
  writeFileSync(join(root, "package.json"), JSON.stringify({
    engines: { node: "22.24.0", pnpm: "10.12.1" },
    packageManager: "pnpm@10.12.1",
    dependencies: { next: "16.4.5", "@oripa/storefront-client": client },
    devDependencies: { "@oripa/storefront-testkit": testkit },
  }));
  writeFileSync(join(root, "pnpm-lock.yaml"), [
    "lockfileVersion: '9.0'", "importers:", "  .:", "    dependencies:",
    "      '@oripa/storefront-client':", `        specifier: ${client}`, `        version: ${client}`,
    "    devDependencies:", "      '@oripa/storefront-testkit':", `        specifier: ${testkit}`, `        version: ${testkit}`, "",
  ].join("\n"));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function mutateJson(file, mutation) {
  const path = join(root, file);
  const value = JSON.parse(readFileSync(path, "utf8"));
  mutation(value);
  writeFileSync(path, JSON.stringify(value));
}

function mutateManifest(mutation) {
  mutateJson(authority.manifest_path, mutation);
  authority.manifest_sha256 = createHash("sha256").update(readFileSync(join(root, authority.manifest_path))).digest("hex");
}

describe("exact alpha.64 Production provenance", () => {
  it.each([true, undefined])("rejects activation_authorized=%s in build provenance", (value) => {
    authority.activation_authorized = value;
    expect(() => validateProvenance(root, authority)).toThrow("Production activation must remain deferred");
  });
  it.each(["node", "pnpm"])("rejects a stale %s toolchain pin", (field) => {
    mutateJson("package.json", (value) => { value.engines[field] = "0.0.0"; });
    expect(() => validateProvenance(root, authority)).toThrow("Runtime toolchain pin mismatch");
  });

  it("rejects the previous production Node version", () => {
    mutateJson("package.json", value => { value.engines.node = "22.23.5"; });
    expect(() => validateProvenance(root, authority)).toThrow("Runtime toolchain pin mismatch");
  });

  it.each(["16.4.2", "16.4.6", "^16.4.5"])("rejects non-exact approved Next pin %s", next => {
    mutateJson("package.json", value => { value.dependencies.next = next; });
    expect(() => validateProvenance(root, authority)).toThrow("Runtime toolchain pin mismatch");
  });

  it("rejects a stale Next or package manager pin", () => {
    mutateJson("package.json", (value) => { value.dependencies.next = "16.4.1"; });
    expect(() => validateProvenance(root, authority)).toThrow("Runtime toolchain pin mismatch");
    mutateJson("package.json", (value) => { value.dependencies.next = "16.4.5"; value.packageManager = "pnpm@10.12.0"; });
    expect(() => validateProvenance(root, authority)).toThrow("Runtime toolchain pin mismatch");
  });

  it("pins the Human-approved PR362 Runtime Source independently of Workflow/main without Activation GO", () => {
    expect(approvedSource.source_sha).toBe("8e9ea10c7b1460ab61cd999cf1eebb3a4b88df3f");
    expect(approvedSource.source_pr).toBe(362);
    expect(approvedSource.source_sha).not.toBe("9d9044b3e9b63263b506a4b73436d016acad5cf9");
    expect(approvedSource.authority).toContain("PR #362. Reviewed HEAD");
    expect(approvedSource.source_sha).not.toBe("721c99a869be210fa6021b40927e8c1c97a4504d");
    expect(approvedSource.authority).toContain("Vite 8.2.6 and Rolldown 1.2.18");
    expect(approvedSource.source_sha).not.toBe("1e3ba92780825a12485f651ea79025ad47f1321b");
    expect(approvedSource.authority).toContain("81e9f6de36cd3a8e3a8280e2d5973432430dc81f");
    expect(approvedSource.authority).toContain("e035d8dea13c58a1b0392565b3bc2663af1041a4");
    expect(approvedSource.source_sha).not.toBe("a64cacbafec52790f322c557d8f21acc9090be14");
    expect(approvedSource.authority).toContain("Required checks 5/5 on 52435934036 Attempt 1");
    expect(approvedSource.authority).toContain("External semver 6.3.2 and 7.8.6");
    expect(approvedSource.authority).toContain("Stage, deployment, activation and Production GO remain unauthorized");
    expect(approvedSource.source_sha).not.toBe("4799fe650a1b69429adb2303f5a46c42b566786e");
    expect(approvedSource.authority).toContain("Platform runtime #821 is approved by #822 at its verified squash");
    expect(approvedSource.authority).toContain("immutable artifact 17357264450");
    expect(approvedSource.authority).toContain("matching HTTPS delivery of all six PNG files");
    expect(approvedSource.authority).toContain("sha256-7b2226a39cfe27e5fc9005fa6e660906650798b573e21608393b47016add9e82");
    expect(approvedSource.authority).toContain("116 existing object keys");
    expect(approvedSource.authority).toContain("18 Hyoryu WebP assets for 134 total");
    expect(approvedSource.authority).toContain("5fb3e81e84f6ecbc41872a52f5b5c7bb1a3490fbcd8c4461b50a7895249ef561");
    expect(approvedSource.authority).toContain("https://game.ori-poke.com");
    expect(approvedSource.authority).not.toContain("Draft review only");
    expect(approvedSource.authority).toContain("one Storefront issuance for #362");
    expect(approvedSource.authority).toContain("Ledger #810 (REL-064) at 230946d84af5849efccff0503a4d0d8d5b050857");
    expect(approvedSource.authority).toContain("all 20 effect images within the 55 brand assets");
    expect(approvedSource.authority).toContain("GTM-5DQRPNN2");
    expect(approvedSource.activation_authorized).toBe(false);
    expect(approvedSource.source_sha).not.toBe("7dc355d3174bdf8a4731741eea7aa4a80752b724");
    expect(approvedSource.source_sha).not.toBe("9702793ec7fdad4332e634b230dc6661ff176655");
    expect(approvedSource.authority.startsWith("Human-approved exact Runtime Source:")).toBe(true);
    expect(approvedSource.authority).toContain("Human approval covers PR #364 Ready and Squash Merge after verification, one Storefront issuance for #362, verification and handoff only");
    expect(approvedSource.authority).not.toContain("Formal Human Source GO is NOT ISSUED");
    expect(approvedSource.authority).not.toContain("Draft candidate exact Runtime Source:");
    expect(approvedSource.platform_authority_merge_sha).toMatch(/^[0-9a-f]{40}$/);
    expect(approvedSource.platform_runtime_source_sha).toBe(expectedPlatformRuntimeSha);
    expect(approvedSource.platform_authority_merge_sha).toBe(expectedPlatformAuthorityMergeSha);
    expect(approvedSource.authority).not.toContain("PR #186 GTM is excluded");
  });

  it.each([
    ["source_pr", 334],
    ["source_pr", 352],
    ["source_pr", 356],
    ["source_pr", "358"],
    ["source_pr", 358],
    ["source_pr", "362"],
    ["source_sha", "38d795f969cca7e689821ea6872dd0fcfdc89dbd"], // #358 squash
    ["source_sha", "e035d8dea13c58a1b0392565b3bc2663af1041a4"], // #362 reviewed HEAD
    ["source_sha", "0cfc555145796393832b0cd8506335e3cd2570c1"], // #352
    ["source_sha", "ce0ca6c927f15b76d0e233faabe95b03d549e3c5"], // #356
    ["source_sha", "88d346d0cb83485404417ca27fe8009d7ed4be79"], // #358 reviewed HEAD
    ["source_pr", "352"],
    ["source_pr", undefined],
    ["source_sha", "0eba9f4b847c13e4877f722fcaa3064ce478f526"], // #334
    ["source_sha", "ea61acfe6df7ce25fa3e3f80767173a0e464d240"], // #352 reviewed HEAD
    ["source_sha", undefined],
  ])("rejects invalid Runtime Source %s=%s", (field, value) => {
    authority[field] = value;
    expect(() => validateProvenance(root, authority)).toThrow("Runtime Source mismatch");
  });

  it.each(["2.0.0-alpha.62", "2.0.0-alpha.63"])("rejects superseded contract %s", (version) => {
    authority.contract_version = version;
    expect(() => validateProvenance(root, authority)).toThrow("unapproved contract version");
  });

  it.each([
    "vendor/oripa/GRADEATDRAW-20261214/artifact-manifest.json",
    "vendor/oripa/ORIPA-20261211/artifact-manifest.json",
    "vendor/oripa/GAMECAT-20261219/other.json",
    undefined,
  ])("rejects an unapproved manifest path %s", (path) => {
    authority.manifest_path = path;
    expect(() => validateProvenance(root, authority)).toThrow("stale provenance authority");
  });

  it.each(["230946d84af5849efccff0503a4d0d8d5b050857", expectedPlatformAuthorityMergeSha, undefined])(
    "rejects ledger, authority or missing SHA as publisher: %s", (sha) => {
      authority.platform_source_sha = sha;
      expect(() => validateProvenance(root, authority)).toThrow("Platform source mismatch");
    },
  );

  it.each(["2.0.0-alpha.56", "2.0.0-alpha.57"])("rejects superseded Public API %s", (version) => {
    authority.public_openapi_version = version;
    expect(() => validateProvenance(root, authority)).toThrow("Public OpenAPI digest mismatch");
  });

  it("rejects a changed minimum Public API or operation count", () => {
    mutateManifest((manifest) => {
      manifest.packages.find((entry) => entry.name === "@oripa/storefront-client").minimum_public_api_contract = "2.0.0-alpha.56";
    });
    expect(() => validateProvenance(root, authority)).toThrow("Public OpenAPI digest mismatch");
    mutateManifest((manifest) => {
      manifest.packages.find((entry) => entry.name === "@oripa/storefront-client").minimum_public_api_contract = "2.0.0-alpha.58";
      manifest.public_openapi.operation_count = 101;
    });
    expect(() => validateProvenance(root, authority)).toThrow("Public OpenAPI digest mismatch");
  });

  it("rejects the previous alpha.45 authority directory", () => {
    authority.contract_version = "2.0.0-alpha.45";
    authority.manifest_path = "vendor/oripa/PREREG-V14-20261016/artifact-manifest.json";
    expect(() => validateProvenance(root, authority)).toThrow("stale provenance authority");
  });


  it("accepts formally approved alpha.64 pins without granting Activation GO", () => {
    expect(validateProvenance(root).contract_version).toBe("2.0.0-alpha.64");
  });
  it("rejects predecessor alpha.51 and alpha.50 pins", () => {
    const current = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    current.dependencies["@oripa/storefront-client"] = "file:vendor/oripa/PAIDY-ALPHA51-20261106/oripa-storefront-client-2.0.0-alpha.51.tgz";
    writeFileSync(join(root, "package.json"), JSON.stringify(current));
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
    current.dependencies["@oripa/storefront-client"] = "file:vendor/oripa/EXCHANGEONLY-ALPHA50-20261104/oripa-storefront-client-2.0.0-alpha.50.tgz";
    writeFileSync(join(root, "package.json"), JSON.stringify(current));
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
    expect(approvedSource.activation_authorized).toBe(false);
  });

  it.each([
    ["ORIPA-20261211", "2.0.0-alpha.63"],
    ["GRADEATDRAW-20261214", "2.0.0-alpha.62"],
    ["EFFECTGRADE-20261214", "2.0.0-alpha.61"],
    ["GUIDE-20261208", "2.0.0-alpha.60"],
    ["LINESUB-20261204", "2.0.0-alpha.59"],
    ["STABILIZATION-20261201", "2.0.0-alpha.57"],
    ["LINE-FRIEND-CV-20261120", "2.0.0-alpha.54"],
    ["STRIPE-CARD-20261125", "2.0.0-alpha.55"],
    ["PAYMENT-PENDING-NOTICE-20261125", "2.0.0-alpha.56"],
    ["PAIDY-20261124", "2.0.0-alpha.53"],
    ["LINE-ALPHA52-20261110", "2.0.0-alpha.52"],
  ])("rejects predecessor package pins in %s", (directory, version) => {
    mutateJson("package.json", (value) => {
      value.dependencies["@oripa/storefront-client"] = `file:vendor/oripa/${directory}/oripa-storefront-client-${version}.tgz`;
    });
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });
  it("rejects superseded alpha.46 source pins under approved alpha.64 authority", () => {
    mutateJson("package.json", (value) => {
      value.dependencies["@oripa/storefront-client"] = "file:vendor/oripa/SHIPPINGMIN-20261023/oripa-storefront-client-2.0.0-alpha.46.tgz";
      value.devDependencies["@oripa/storefront-testkit"] = "file:vendor/oripa/SHIPPINGMIN-20261023/oripa-storefront-testkit-2.0.0-alpha.46.tgz";
    });
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });
  it("rejects predecessor alpha.45 source pins under alpha.64 authority", () => {
    mutateJson("package.json", (value) => {
      value.dependencies["@oripa/storefront-client"] = "file:vendor/oripa/PREREG-V14-20261016/oripa-storefront-client-2.0.0-alpha.45.tgz";
      value.devDependencies["@oripa/storefront-testkit"] = "file:vendor/oripa/PREREG-V14-20261016/oripa-storefront-testkit-2.0.0-alpha.45.tgz";
    });
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });

  it("rejects alpha.44 dependencies under the new Production authority", () => {
    mutateJson("package.json", (value) => {
      value.dependencies["@oripa/storefront-client"] = "file:vendor/oripa/SIGNUP-SMS-GATE-20261012/oripa-storefront-client-2.0.0-alpha.44.tgz";
      value.devDependencies["@oripa/storefront-testkit"] = "file:vendor/oripa/SIGNUP-SMS-GATE-20261012/oripa-storefront-testkit-2.0.0-alpha.44.tgz";
    });
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });

  it("rejects the old alpha.44 authority for new source dependencies", () => {
    authority.contract_version = "2.0.0-alpha.44";
    authority.manifest_path = "vendor/oripa/SIGNUP-SMS-GATE-20261012/artifact-manifest.json";
    authority.artifact_id = "11745799489";
    expect(() => validateProvenance(root, authority)).toThrow("stale provenance authority");
  });

  it("rejects alpha.44 authority even with the current directory", () => {
    authority.contract_version = "2.0.0-alpha.44";
    expect(() => validateProvenance(root, authority)).toThrow("unapproved contract version");
  });
  it("rejects predecessor alpha.41 source dependency pins", () => {
    cpSync("src/test/fixtures/production-alpha41/package.json", join(root, "package.json"));
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });

  it("rejects predecessor alpha.40 source dependency pins", () => {
    cpSync("src/test/fixtures/production-alpha40/package.json", join(root, "package.json"));
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });

  it("rejects predecessor alpha.39 source dependency pins", () => {
    cpSync("src/test/fixtures/production-alpha39/package.json", join(root, "package.json"));
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });

  it("accepts approved source pins, immutable artifact identity and every digest", () => {
    expect(validateProvenance(root)).toMatchObject({
      source_sha: "8e9ea10c7b1460ab61cd999cf1eebb3a4b88df3f",
      contract_version: "2.0.0-alpha.64", contract_artifact_id: "17357264450",
      contract_manifest_path: "vendor/oripa/GAMECAT-20261219/artifact-manifest.json",
      contract_manifest_sha256: "3e4e3a97c0df39d7f74267eec6d6bf509c0a7d057f272b21749b3e0c6c912ec5",
      client_pin: "2.0.0-alpha.64", testkit_pin: "2.0.0-alpha.64", public_openapi_pin: "2.0.0-alpha.58",
      platform_runtime_source_sha: expectedPlatformRuntimeSha,
      platform_authority_merge_sha: expectedPlatformAuthorityMergeSha,
      contract_archive_sha256: "4d9e96cef8744d557e3fa15088d098bc96856cb59a994358eb70039409ca5ed0",
      platform_source_sha: "f3f2ee3c04f42dafaaacf5bd6cf6e893de0d1897",
      client_sha256: "90714ecbab6937f3e92d0faa92c91ba629d380526af0b73ba93937ea55cd0bb8",
      testkit_sha256: "445b62b0cc56ce1ef68f141113808e99181467ab376561d1f3e4a93afa0ebad8",
      public_openapi_sha256: "7a436155d16aa6dd058f4a2d1af8c53b72b94a07dec641941573c65f3974ce13",
    });
  });

  it.each(["2.0.0-alpha.36", "2.0.0-alpha.37", "2.0.0-alpha.38", "2.0.0-alpha.39", "2.0.0-alpha.40", "2.0.0-alpha.41", "2.0.0-alpha.42", "2.0.0-alpha.43", "2.0.0-alpha.44", "2.0.0-alpha.45", "2.0.0-alpha.46", "2.0.0-alpha.47", "2.0.0-alpha.48", "2.0.0-alpha.49"])("rejects %s source pins", (version) => {
    mutateJson("package.json", (value) => {
      value.dependencies["@oripa/storefront-client"] = `file:vendor/oripa/GAMECAT-20261219/oripa-storefront-client-${version}.tgz`;
    });
    expect(() => validateProvenance(root)).toThrow("source dependency pin mismatch");
  });

  it.each(["2.0.0-alpha.36", "2.0.0-alpha.37", "2.0.0-alpha.38", "2.0.0-alpha.39", "2.0.0-alpha.40", "2.0.0-alpha.41", "2.0.0-alpha.42", "2.0.0-alpha.43", "2.0.0-alpha.44", "2.0.0-alpha.45", "2.0.0-alpha.46", "2.0.0-alpha.47", "2.0.0-alpha.48", "2.0.0-alpha.49"])("rejects %s manifest contract", (version) => {
    mutateManifest((manifest) => { manifest.bundle.version = version; });
    expect(() => validateProvenance(root, authority)).toThrow("source and manifest contract mismatch");
  });

  it.each([
    ["#817 and #818", "5b43cccb832a93c960367e62eca579c083f2262a", "16503bc312b2652621a24731c23f5889ca850313"],
    ["#817 and #822", "5b43cccb832a93c960367e62eca579c083f2262a", expectedPlatformAuthorityMergeSha],
    ["#821 and #818", expectedPlatformRuntimeSha, "16503bc312b2652621a24731c23f5889ca850313"],
    ["reversed roles", expectedPlatformAuthorityMergeSha, expectedPlatformRuntimeSha],
    ["#821 reviewed HEAD", "c8324b38e7da848eb3abab248301c97542f1a6de", expectedPlatformAuthorityMergeSha],
    ["#822 reviewed HEAD", expectedPlatformRuntimeSha, "2d483b413aace7f1e19c5955dacc8361c7ae1cba"],
  ])("rejects invalid Platform pairing: %s", (_, runtime, merge) => {
    authority.platform_runtime_source_sha = runtime;
    authority.platform_authority_merge_sha = merge;
    expect(() => validateProvenance(root, authority)).toThrow("Platform runtime authority mismatch");
  });

  it.each(["platform_runtime_source_sha", "platform_authority_merge_sha"])("rejects wrong %s", (field) => {
    authority[field] = "f".repeat(40);
    expect(() => validateProvenance(root, authority)).toThrow("Platform runtime authority mismatch");
  });

  it.each([
    ["platform_runtime_source_sha", "c875bea717235bc6eadfd7c3d59ba142f4ee815c"], // #811
    ["platform_runtime_source_sha", "4f19d76be9aaaab7e4764e0f48d960209797be96"], // #817 reviewed HEAD
    ["platform_runtime_source_sha", "ddeaf3941fd3fbc35541dd3ef12db2085586ba06"], // #819
    ["platform_authority_merge_sha", "172ee188e6df42afbca0bea6905da06a07bf701f"], // #816
    ["platform_authority_merge_sha", "5b43cccb832a93c960367e62eca579c083f2262a"], // #817 runtime
    ["platform_authority_merge_sha", expectedPlatformRuntimeSha], // #821 runtime
    ["platform_runtime_source_sha", "16503bc312b2652621a24731c23f5889ca850313"], // #818 authority
    ["platform_authority_merge_sha", "b3a1623f2b27031e1f446d3dc01803d487e5850d"], // #818 reviewed HEAD
    ["platform_authority_merge_sha", "ddeaf3941fd3fbc35541dd3ef12db2085586ba06"], // #819
    ["platform_runtime_source_sha", "dea0b3c6ba70f0b2d449f3ab9824aa0c27394fb1"], // #796
    ["platform_authority_merge_sha", "157f03c46b3f9e063f7bdaa919d152b6183e89af"], // #799
    ["platform_authority_merge_sha", "b2c6d073659dee43b9ba349f4cc24c00354d0e84"], // #816 reviewed HEAD
    ["platform_authority_merge_sha", "230946d84af5849efccff0503a4d0d8d5b050857"], // #810 ledger
    ["platform_authority_merge_sha", "c875bea717235bc6eadfd7c3d59ba142f4ee815c"], // #811 runtime
    ["platform_runtime_source_sha", "f3f2ee3c04f42dafaaacf5bd6cf6e893de0d1897"], // #809 publisher
    ["platform_runtime_source_sha", "230946d84af5849efccff0503a4d0d8d5b050857"], // #810 ledger
    ["platform_runtime_source_sha", expectedPlatformAuthorityMergeSha],
    ["platform_runtime_source_sha", "45539dd8e1f156d04a81560acdcc4d3d3fc9edb9"],
    ["platform_runtime_source_sha", "1f4672a833a59f9aac58a15ccd8ded942d557046"],
    ["platform_runtime_source_sha", "e701bd6ac46d213f598672e626dc6c297caea09b"], // superseded #791
    ["platform_runtime_source_sha", "37ff990a9e0d79992ac3868504ad34cef3db4870"], // #796 reviewed head
    ["platform_authority_merge_sha", "50f7bf26d0ffd727cc8144e90525a4fd1f4a4235"], // superseded #794
    ["platform_authority_merge_sha", "cb869f5634ba8c94713b660bb2395183f0033f26"], // #799 reviewed head
    ["platform_authority_merge_sha", "dea0b3c6ba70f0b2d449f3ab9824aa0c27394fb1"], // #796 runtime
    ["platform_runtime_source_sha", "157f03c46b3f9e063f7bdaa919d152b6183e89af"], // authority is not the runtime
    ["platform_authority_merge_sha", "3eac5b33e64f90ad917dc37c3497f4c271c1ef09"], // #794 reviewed head
    ["platform_authority_merge_sha", "12bc8a4ebd62b7ffc090218f730409cd16c9d0a1"],
    ["platform_authority_merge_sha", "e701bd6ac46d213f598672e626dc6c297caea09b"],
    ["platform_authority_merge_sha", "1f4672a833a59f9aac58a15ccd8ded942d557046"],
    ["platform_runtime_source_sha", "5a0d742a92e5da1bcf43c6722af82092fc9ef81a"],
    ["platform_authority_merge_sha", "741d2b750e47bfec8f183d386d5efce90c0b23d1"],
    ["platform_runtime_source_sha", "3de56a1f145aab4b29641960cc1886c212750cee"],
    ["platform_authority_merge_sha", "531ac9f3ba642cc59fc761fe6479dcd5293dbeda"],
    ["platform_runtime_source_sha", "42cac7fd8e176b8686fedffc7673734036bf670e"],
    ["platform_authority_merge_sha", "bfb84acd214eb148585d2b4212a0199ec254d34c"],
    ["platform_runtime_source_sha", "b66e9a817d53dc77c2b327c3ccdd19790e204d57"],
    ["platform_authority_merge_sha", "81c8147095d4b79bc2d47bf58938b01809db4b58"],
    ["platform_runtime_source_sha", "cad8be03cbab8b7fba18825a4a9b2a276f402010"],
    ["platform_authority_merge_sha", "8eadec09a187e3f220dc09d36e9a14b98511931b"],
    ["platform_runtime_source_sha", "b5c28015ef94cb80f6702a61b1237cacd91d9863"],
    ["platform_authority_merge_sha", "8f9f9a8c9181361a6cbc540b54ddc476ad7fc9d1"],
    ["platform_runtime_source_sha", "9235350523accdb2c3d41dca869d7d44f0863ba5"],
    ["platform_authority_merge_sha", "ccd8468de1d8375fae5df30b92eca81305938c3a"],
    ["platform_runtime_source_sha", "0254792e8dc0baafbef45c6f2ca861ee91cfa191"],
    ["platform_authority_merge_sha", "3442dfb875630ed2009896657092032db12a6de4"],
    ["platform_authority_merge_sha", "PENDING_HUMAN_SOURCE_GO"],
    ["platform_authority_merge_sha", "0372d25ea61a4e6f15485568819f8f1029443b73"],
    ["platform_authority_merge_sha", "8b0b1aa5b8fba7c0a14155ac34740eba6f1e22ce"],
    ["platform_authority_merge_sha", "1086d776"],
    ["platform_runtime_source_sha", "538a208c025fcc5a7d6f9914d3c428b9ef702dbe"],
    ["platform_authority_merge_sha", "6deba7e8fe4b85ae43b66b7437b46db94ad7c814"],
    ["platform_runtime_source_sha", "cba63981e443992d7b4f9ebcd0ee219dce38c0f9"],
    ["platform_runtime_source_sha", "e4361ece51fc1249a5cfb2c64cf56d3aa4bb0c29"],
    ["platform_authority_merge_sha", "d823c2f80c1500990289b06da8e5504d7b48c2e5"],
  ])("rejects superseded %s", (field, value) => {
    authority[field] = value;
    expect(() => validateProvenance(root, authority)).toThrow("Platform runtime authority mismatch");
  });

  it("keeps artifact source separate from runtime source", () => {
    authority.platform_source_sha = authority.platform_runtime_source_sha;
    expect(() => validateProvenance(root, authority)).toThrow("Platform source mismatch");
    authority.platform_source_sha = "0".repeat(40);
    expect(() => validateProvenance(root, authority)).toThrow("Platform source mismatch");
  });

  it.each([undefined, "8b0b1aa5b8fba7c0a14155ac34740eba6f1e22ce", "a6affd68253a0bb162fb480159778f4c79dd51ab"])("rejects missing, base-only or full PR666 runtime source %s", (value) => {
    authority.platform_runtime_source_sha = value;
    expect(() => validateProvenance(root, authority)).toThrow("Platform runtime authority mismatch");
  });

  it.each([null, undefined, "5ade57a7d40830a2cf137552f242a2001724b295", "3eee947ba34a6af55a1c396dbb14bb4032d14127"])("rejects missing, obsolete or reviewed-head Platform authority %s", (value) => {
    authority.platform_authority_merge_sha = value;
    expect(() => validateProvenance(root, authority)).toThrow("Platform runtime authority mismatch");
  });

  it("retains the contract publisher independently of the derived runtime", () => {
    expect(validateProvenance(root).platform_source_sha).toBe("f3f2ee3c04f42dafaaacf5bd6cf6e893de0d1897");
    authority.platform_source_sha = "8b0b1aa5b8fba7c0a14155ac34740eba6f1e22ce";
    expect(() => validateProvenance(root, authority)).toThrow("Platform source mismatch");
  });

  it("rejects wrong outer archive authority", () => {
    authority.contract_archive_sha256 = "0".repeat(64);
    expect(() => validateProvenance(root, authority)).toThrow("Contract archive authority mismatch");
  });

  it.each([
    "GAMECAT-20261219 / 2.0.0-alpha.64, additive over 2.0.0-alpha.63.",
    "Public API and minimum 2.0.0-alpha.58 (111 operations). Site Schema 2.0.0-alpha.23 remains pinned to",
    "11f6bee77dd463c2f90352537f817404cf3042bd, SHA-256 b4ca0ddb0ec8a6f4bda6dfec40fb5f3f5098a837160310be64de97cab36740c2.",
    "- [Source](https://github.com/ideal-sol/oripa/pull/809) f3f2ee3c04f42dafaaacf5bd6cf6e893de0d1897",
    "- [Ledger REL-064](https://github.com/ideal-sol/oripa/blob/230946d84af5849efccff0503a4d0d8d5b050857/manifests/storefront-contract-releases.json)",
    "- [Publication](https://github.com/ideal-sol/oripa/actions/runs/50605478260) attempt 1, artifact 17357264450 oripa-storefront-contract-2.0.0-alpha.64",
    "- ZIP SHA-256 4d9e96cef8744d557e3fa15088d098bc96856cb59a994358eb70039409ca5ed0",
    "- SHA256SUMS SHA-256 addf1b314c32a706618052478b1186d764e0de269b945d00df0fd29052e5c327",
    "- artifact-manifest.json SHA-256 3e4e3a97c0df39d7f74267eec6d6bf509c0a7d057f272b21749b3e0c6c912ec5",
    "- oripa-storefront-client-2.0.0-alpha.64.tgz SHA-256 90714ecbab6937f3e92d0faa92c91ba629d380526af0b73ba93937ea55cd0bb8",
    "- oripa-storefront-testkit-2.0.0-alpha.64.tgz SHA-256 445b62b0cc56ce1ef68f141113808e99181467ab376561d1f3e4a93afa0ebad8",
    "- public.openapi.json SHA-256 7a436155d16aa6dd058f4a2d1af8c53b72b94a07dec641941573c65f3974ce13",
  ])("rejects missing, duplicate or modified authentic declaration %s", (line) => {
    const path = join(root, dirname(authority.manifest_path), "PROVENANCE.md");
    const content = readFileSync(path, "utf8");
    expect(content).toContain(line);
    for (const mutation of [content.replace(line, ""), `${content}\n${line}\n`, content.replace(line, `${line}tampered`)]) {
      expect(mutation).not.toBe(content);
      writeFileSync(path, mutation);
      expect(() => validateProvenance(root)).toThrow("Formal alpha.64 provenance digest mismatch");
    }
  });

  it.each(["Artifact ID: invalid", "- Artifact ID: `11745799489`", "Publication: invalid",
    "- Workflow: https://github.com/ideal-sol/oripa/actions/runs/38247721027",
    "Outer ZIP SHA256: invalid", "| Outer ZIP | `invalid` |"])("rejects appended legacy declaration %s", (line) => {
    const path = join(root, dirname(authority.manifest_path), "PROVENANCE.md");
    writeFileSync(path, `${readFileSync(path, "utf8")}\n${line}\n`);
    expect(() => validateProvenance(root)).toThrow("Formal alpha.64 provenance digest mismatch");
  });

  it.each(["50605478260", "17357264450", approvedSource.contract_archive_sha256])("rejects altered evidence identity %s", (value) => {
    const path = join(root, dirname(authority.manifest_path), "PROVENANCE.md");
    const content = readFileSync(path, "utf8");
    expect(content).toContain(value);
    const altered = content.replaceAll(value, "0".repeat(value.length));
    expect(altered).not.toBe(content);
    writeFileSync(path, altered);
    expect(() => validateProvenance(root)).toThrow("Formal alpha.64 provenance digest mismatch");
  });

  it("rejects changed SHA256SUMS", () => {
    writeFileSync(join(root, dirname(authority.manifest_path), "SHA256SUMS"), "tampered");
    expect(() => validateProvenance(root)).toThrow("SHA256SUMS digest mismatch");
  });

  it("rejects a rewritten manifest even if metadata supplies its new digest", () => {
    mutateManifest((manifest) => { manifest.generated_at = "2099-01-01T00:00:00Z"; });
    expect(() => validateProvenance(root, authority)).toThrow("unapproved formal manifest digest");
  });

  it("rejects wrong Public OpenAPI version", () => {
    mutateManifest((manifest) => { manifest.public_openapi.version = "2.0.0-alpha.35"; });
    expect(() => validateProvenance(root, authority)).toThrow("Public OpenAPI digest mismatch");
  });

  it.each([undefined, 17357264450, "16752385417", "15827601978", "10786577344"])("rejects stale Artifact ID %s in protected metadata", id => {
    authority.artifact_id = id;
    expect(() => validateProvenance(root, authority)).toThrow("Artifact ID mismatch");
  });

  it("rejects a stale Artifact ID in source provenance", () => {
    const path = join(root, dirname(authority.manifest_path), "PROVENANCE.md");
    const content = readFileSync(path, "utf8");
    const altered = content.replace("17357264450", "10786577344");
    expect(altered).not.toBe(content);
    writeFileSync(path, altered);
    expect(() => validateProvenance(root)).toThrow("Formal alpha.64 provenance digest mismatch");
  });

  it("rejects a wrong manifest digest", () => {
    authority.manifest_sha256 = "0".repeat(64);
    expect(() => validateProvenance(root, authority)).toThrow("manifest digest mismatch");
  });

  it("rejects alpha.38 authority even with the current artifact directory", () => {
    authority.contract_version = "2.0.0-alpha.38";
    expect(() => validateProvenance(root, authority)).toThrow("unapproved contract version");
  });

  it("rejects the old Platform source", () => {
    authority.platform_source_sha = "e16f65504dc5286de2fcd70988b770d1a16d1eaf";
    expect(() => validateProvenance(root, authority)).toThrow("Platform source mismatch");
  });

  it("rejects a mismatched manifest Platform source", () => {
    mutateManifest((manifest) => { manifest.source_commit = "f".repeat(40); });
    expect(() => validateProvenance(root, authority)).toThrow("Platform source mismatch");
  });

  it("rejects a mutable manifest", () => {
    mutateManifest((manifest) => { manifest.bundle.immutable = false; });
    expect(() => validateProvenance(root, authority)).toThrow("source and manifest contract mismatch");
  });

  it.each(["client", "testkit"])("rejects an incorrect %s authority digest", (name) => {
    authority[`${name}_sha256`] = "0".repeat(64);
    expect(() => validateProvenance(root, authority)).toThrow("Client/Testkit mismatch");
  });

  it("rejects an incorrect Public OpenAPI authority digest", () => {
    authority.public_openapi_sha256 = "0".repeat(64);
    expect(() => validateProvenance(root, authority)).toThrow("Public OpenAPI digest mismatch");
  });

  it.each(["sha256", "file"])("rejects a mismatched Public OpenAPI manifest %s", (field) => {
    mutateManifest((manifest) => { manifest.public_openapi[field] = "wrong"; });
    expect(() => validateProvenance(root, authority)).toThrow("Public OpenAPI digest mismatch");
  });

  it.each(["missing", "duplicate"])("rejects %s Artifact ID evidence", (kind) => {
    const path = join(root, dirname(authority.manifest_path), "PROVENANCE.md");
    const content = readFileSync(path, "utf8");
    writeFileSync(path, kind === "missing" ? "missing" : `${content}\n${content}`);
    expect(() => validateProvenance(root)).toThrow("Formal alpha.64 provenance digest mismatch");
  });

  it.each(["client", "testkit"])("rejects a mixed %s manifest version", (name) => {
    mutateManifest((manifest) => { manifest.packages.find((entry) => entry.name === `@oripa/storefront-${name}`).version = "2.0.0-alpha.37"; });
    expect(() => validateProvenance(root, authority)).toThrow("Client/Testkit mismatch");
  });

  it("rejects a mismatched Testkit client requirement", () => {
    mutateManifest((manifest) => { manifest.packages.find((entry) => entry.name === "@oripa/storefront-testkit").storefront_client_version = "2.0.0-alpha.37"; });
    expect(() => validateProvenance(root, authority)).toThrow("Client/Testkit mismatch");
  });

  it.each(["oripa-storefront-client-2.0.0-alpha.64.tgz", "oripa-storefront-testkit-2.0.0-alpha.64.tgz", "public.openapi.json"])(
    "rejects changed artifact bytes: %s", (file) => {
      writeFileSync(join(root, dirname(authority.manifest_path), file), "tampered");
      expect(() => validateProvenance(root)).toThrow(/digest mismatch/);
    },
  );

  it.each(["AGENCY-004A", "CONTACT-PREFILL-001", "DRAW-20260925", "SHIPONLY-20260926"])("rejects stale %s authority", (directory) => {
    authority.manifest_path = `vendor/oripa/${directory}/artifact-manifest.json`;
    expect(() => validateProvenance(root, authority)).toThrow("stale provenance authority");
  });

  it("rejects a mismatched lockfile pin", () => {
    const path = join(root, "pnpm-lock.yaml");
    writeFileSync(path, readFileSync(path, "utf8").replaceAll("alpha.64", "alpha.41"));
    expect(() => validateProvenance(root)).toThrow("lockfile pin mismatch");
  });

  it("binds validation and manifest to the exact runtime source in the canonical workflow", () => {
    const workflow = readFileSync(".github/workflows/production-artifact.yml", "utf8");
    expect(workflow).not.toContain("AGENCY-004A");
    expect(workflow).not.toContain("alpha.36");
    expect(workflow).not.toContain("alpha.37");
    expect(workflow).toContain("ref: ${{ steps.source.outputs.source_sha }}");
    expect(workflow).toContain("INPUT_SOURCE_SHA: ${{ inputs.source_sha }}");
    expect(workflow).toContain("...provenance,");
    expect(workflow).toContain("Contract provenance source mismatch");
    expect(workflow.match(/Contract provenance mismatch:/g)).toHaveLength(2);
    expect(workflow.indexOf("Validate approved Contract provenance")).toBeLessThan(workflow.indexOf("Build exact production application"));
  });
});

function git(...args) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

const names = ["policy-gate", "quality-gate", "security-gate", "integration-gate", "ci-gate"];
function checks(sha) {
  return { total_count: 5, check_runs: names.map((name, index) => ({
    name, id: index + 1, head_sha: sha, started_at: "2026-09-24T00:00:00Z",
    status: "completed", conclusion: "success",
    app: { id: 15368, slug: "github-actions", owner: { login: "github" } },
  })) };
}

describe("Production source authority", () => {
  let source;
  let workflow;
  let sourceTree;
  let workflowTree;
  const sourceHead = "a".repeat(40);
  const workflowHead = "b".repeat(40);
  let responses;

  beforeEach(() => {
    git("init", "-q");
    git("config", "user.email", "test@example.invalid");
    git("config", "user.name", "Source authority test");
    git("add", ".");
    git("commit", "-qm", "approved source");
    source = git("rev-parse", "HEAD");
    sourceTree = git("rev-parse", "HEAD^{tree}");
    mkdirSync(join(root, "docs"));
    // Test the actual formal approval text with a synthetic local Source SHA.
    writeFileSync(join(root, "docs/production-approved-source.json"), JSON.stringify({
      ...approvedSource, source_sha: source,
    }));
    git("add", ".");
    git("commit", "-qm", "workflow authority");
    workflow = git("rev-parse", "HEAD");
    workflowTree = git("rev-parse", "HEAD^{tree}");
    const pull = (sha, head) => ({ merged: true, merge_commit_sha: sha, base: { ref: "main" }, head: { sha: head, repo: { full_name: approvedSource.repository } } });
    responses = {
      "branches/main": { protected: true, commit: { sha: workflow } },
      [`pulls/${approvedSource.source_pr}`]: pull(source, sourceHead),
      "pulls/111": pull(workflow, workflowHead),
      [`git/commits/${source}`]: { tree: { sha: sourceTree } },
      [`git/commits/${sourceHead}`]: { tree: { sha: sourceTree } },
      [`git/commits/${workflow}`]: { tree: { sha: workflowTree } },
      [`git/commits/${workflowHead}`]: { tree: { sha: workflowTree } },
      [`commits/${workflow}/pulls?per_page=100`]: [{ number: 111, merge_commit_sha: workflow, base: { ref: "main" } }],
    };
  });

  function get(path) {
    if (path in responses) return Promise.resolve(responses[path]);
    if (path.includes("/check-runs?")) {
      const sha = path.split("/")[1];
      return Promise.resolve(sha === workflow ? { total_count: 0, check_runs: [] } : checks(sha));
    }
    throw new Error(path);
  }

  it("accepts reviewed-tree checks when squash checks are empty without changing runtime source", async () => {
    expect(await authorize(root, source, workflow, get)).toMatchObject({
      source_sha: source, workflow_sha: workflow, reviewed_sha: sourceHead, workflow_reviewed_sha: workflowHead,
    });
  });

  it.each([
    ["source_pr", "358"],
    ["source_pr", 358],
    ["source_pr", "362"],
    ["source_sha", "38d795f969cca7e689821ea6872dd0fcfdc89dbd"], // #358 squash
    ["source_sha", "e035d8dea13c58a1b0392565b3bc2663af1041a4"], // #362 reviewed HEAD
    ["source_pr", 352],
    ["source_pr", 356],
    ["activation_authorized", true],
  ])("rejects workflow authority %s=%s before looking up GitHub", async (field, value) => {
    mutateJson("docs/production-approved-source.json", (record) => { record[field] = value; });
    git("add", ".");
    git("commit", "-qm", "invalid workflow authority");
    await expect(authorize(root, source, git("rev-parse", "HEAD"), get)).rejects.toThrow("Human-approved source mismatch");
  });

  it("still rejects an unapproved Draft authority before any GitHub authority lookup", async () => {
    mutateJson("docs/production-approved-source.json", (value) => {
      value.authority = "Draft candidate exact Runtime Source: synthetic unapproved fixture; Formal Human Source GO is NOT ISSUED";
    });
    git("add", ".");
    git("commit", "-qm", "unapproved Draft candidate");
    let consulted = false;
    await expect(authorize(root, source, git("rev-parse", "HEAD"), async () => {
      consulted = true;
      throw new Error("must not consult GitHub for an unapproved candidate");
    })).rejects.toThrow("Human-approved source mismatch");
    expect(consulted).toBe(false);
  });

  it.each(["21bae8393325d69d12aee3a816c0f3946b510084", "32f7dcfc9077b7cb69820070fb27bbdb34dfd34e", "1e3ba92780825a12485f651ea79025ad47f1321b", "main", "abc", "A".repeat(40), "0".repeat(40), "f".repeat(40),
    "dcde7c91926d725a69b305e7bd9cc9b48d5d4fe6",
    "00e10604ee262470a96f4c392d2c3b4f2511e98a", "cc398cc4d943f4a426fa9540cc6258edf9bc5208",
    "7dc355d3174bdf8a4731741eea7aa4a80752b724", "9702793ec7fdad4332e634b230dc6661ff176655",
    "7da93eb695f38b7cf804eba59a3642da0b9dc073",
    "342341a82131a7f80a4e7508172f1e764ec7ad84", "b85afec9aba0e72732366e8e12701cef39a06e06"])("rejects invalid or nonmatching fixture source %s", async (sha) => {
    await expect(authorize(root, sha, workflow, get)).rejects.toThrow();
  });

  it("does not substitute current main for approved source", async () => {
    await expect(authorize(root, workflow, workflow, get)).rejects.toThrow("Human-approved source mismatch");
  });

  it("rejects main advancing during authorization without changing the fixed source", async () => {
    let mainReads = 0;
    const movingMain = (path) => {
      if (path === "branches/main" && ++mainReads > 1) {
        return Promise.resolve({ protected: true, commit: { sha: "c".repeat(40) } });
      }
      return get(path);
    };
    await expect(authorize(root, source, workflow, movingMain)).rejects.toThrow("protected main moved");
  });

  it("rejects a nonexistent SHA even when named in metadata", async () => {
    const missing = "f".repeat(40);
    mutateJson("docs/production-approved-source.json", (value) => { value.source_sha = missing; });
    git("add", ".");
    git("commit", "-qm", "nonexistent source metadata");
    await expect(authorize(root, missing, git("rev-parse", "HEAD"), get)).rejects.toThrow();
  });

  it.each(["unmerged", "wrong merge SHA", "wrong base"])("rejects an incorrect source PR: %s", async (kind) => {
    const pull = responses[`pulls/${approvedSource.source_pr}`];
    if (kind === "unmerged") pull.merged = false;
    if (kind === "wrong merge SHA") pull.merge_commit_sha = "f".repeat(40);
    if (kind === "wrong base") pull.base.ref = "other";
    await expect(authorize(root, source, workflow, get)).rejects.toThrow("merged source PR mismatch");
  });

  it("rejects reviewed tree mismatch", async () => {
    responses[`git/commits/${sourceHead}`].tree.sha = workflowTree;
    await expect(authorize(root, source, workflow, get)).rejects.toThrow("reviewed tree mismatch");
  });

  it("rejects missing checks on the Runtime Source reviewed head", async () => {
    const payload = checks(sourceHead);
    payload.check_runs = payload.check_runs.filter((check) => check.name !== "security-gate");
    payload.total_count = payload.check_runs.length;
    responses[`commits/${sourceHead}/check-runs?filter=all&per_page=100&page=1`] = payload;
    await expect(authorize(root, source, workflow, get)).rejects.toThrow("required checks not successful");
  });

  it("does not fall back when a single current required check exists", async () => {
    const payload = checks(workflow);
    payload.check_runs = payload.check_runs.slice(0, 1);
    payload.total_count = 1;
    responses[`commits/${workflow}/check-runs?filter=all&per_page=100&page=1`] = payload;
    await expect(authorize(root, source, workflow, get)).rejects.toThrow("required checks not successful");
  });

  it("rejects ambiguous workflow merge evidence when current checks are empty", async () => {
    const pulls = responses[`commits/${workflow}/pulls?per_page=100`];
    pulls.push({ ...pulls[0], number: 112 });
    await expect(authorize(root, source, workflow, get)).rejects.toThrow("current workflow merge authority missing");
  });

  it("does not fall back around failed current checks", async () => {
    const payload = checks(workflow);
    payload.check_runs[0].conclusion = "failure";
    responses[`commits/${workflow}/check-runs?filter=all&per_page=100&page=1`] = payload;
    await expect(authorize(root, source, workflow, get)).rejects.toThrow("required checks not successful");
  });

  it("rejects checks from an untrusted app", async () => {
    const payload = checks(sourceHead);
    payload.check_runs[0].app.id = 1;
    await expect(checkRuns(async () => payload, sourceHead)).rejects.toThrow("check source mismatch");
  });
});
