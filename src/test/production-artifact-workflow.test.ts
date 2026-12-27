import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { brandAssetUrl, brandAssetVersion } from "@/lib/brand-assets";

const workflow = readFileSync(".github/workflows/production-artifact.yml", "utf8");
const sourceValidation = workflow.match(
  /- name: Validate source and contracts\n[\s\S]*?run: \|\n([\s\S]*?)(?=\n      - name:)/,
)?.[1];
const apiBase = "/api" + "/v2";
const validation = workflow.match(
  /- name: Validate production site URL\n[\s\S]*?node --input-type=module <<'NODE'\n([\s\S]*?)\n          NODE/,
)?.[1];

function validate(value?: string) {
  const env = { ...process.env };
  delete env.NEXT_PUBLIC_SITE_URL;
  if (value !== undefined) env.NEXT_PUBLIC_SITE_URL = value;
  return spawnSync(process.execPath, ["--input-type=module"], {
    input: validation,
    encoding: "utf8",
    env,
  });
}

describe("production artifact canonical audit toolchain", () => {
  it("retains main build-authority verification and the single approved container", () => {
    expect(workflow).toContain('build-authority/scripts/verify-gtm-build.mjs');
    expect(workflow.match(/NEXT_PUBLIC_GTM_ID: GTM-5DQRPNN2/g)).toHaveLength(1);
    expect(workflow).not.toContain('GTM-M6QJSWLQ');
    const verifier = readFileSync("scripts/verify-gtm-build.mjs", "utf8");
    expect(verifier).toContain('"src/components/payment/payment-thanks.tsx"');
    expect(verifier).toContain('"src/components/payment/use-payment-polling.ts"');
    expect(verifier).toContain('await verifyClientChunks(clientChunks, state)');
  });
  it("pins both toolchains and Next without changing the manifest toolchain", () => {
    expect(workflow).toContain("PNPM_VERSION: 10.12.1");
    expect(workflow).toContain("PNPM_AUDIT_VERSION: 11.25.0");
    expect(workflow).toContain("NODE_VERSION: 22.24.0");
    expect(workflow.match(/16\.4\.5/g)).toHaveLength(3);
    expect(workflow).not.toContain("16.3.8");
    expect(workflow).not.toContain("16.3.3");
    expect(workflow).not.toContain("16.3.6");
    expect(workflow).not.toContain("pnpm audit --audit-level high");
    expect(workflow).toContain("pnpm_version: process.env.PNPM_VERSION");
    expect(sourceValidation).toContain('audit_root="$(mktemp -d)"');
    expect(sourceValidation).toContain('cd "$audit_root"');
    expect(sourceValidation).toContain('--collect "$GITHUB_WORKSPACE/runtime" "$audit_root"');
    expect(workflow).toContain('test "$(node --version)" = "v$NODE_VERSION"');
    expect(workflow).toContain('test "$(pnpm --version)" = "$PNPM_VERSION"');
    expect(workflow).toContain('export NEXT_VERSION_ACTUAL="$next_version"');
    expect(workflow).toContain("next_version: process.env.NEXT_VERSION_ACTUAL");
    expect(workflow).toContain(`NEXT_PUBLIC_PLATFORM_API_BASE_URL: ${apiBase}`);
    const build = workflow.split("- name: Build exact production application")[1]?.split("      - name:")[0];
    expect(build).toContain(`test "$NEXT_PUBLIC_PLATFORM_API_BASE_URL" = "${apiBase}"`);
    expect(build).toContain("NEXT_PUBLIC_GTM_ID: GTM-5DQRPNN2");
    expect(build).not.toContain("unset NEXT_PUBLIC_PLATFORM_API_BASE_URL");
  });

  it.each([
    ["Set up exact pnpm and frozen dependencies", 'test "$(node -p "require(\'./node_modules/next/package.json\').version")" = "16.4.5"'],
    ["Package filesystem release", 'test "$next_version" = "16.4.5"'],
    ["Verify re-download and ARM64 runtime", 'test "$(node -p "require(\'./artifact-manifest.json\').next_version")" = "16.4.5"'],
  ])("keeps the exact Next version check fail-closed at %s", (name, command) => {
    const step = workflow.split(`- name: ${name}`)[1]?.split("      - name:")[0];
    expect(step).toContain(command);
    for (const actual of ["16.4.5", "16.4.2", "16.4.6", "16.3.8", "16.4.20", ""]) {
      // Run only this assertion with synthetic version reads: no Build/package/Dispatch.
      const result = spawnSync("bash", ["-s"], {
        encoding: "utf8",
        env: { ...process.env, FIXTURE_NEXT_VERSION: actual },
        input: `set -euo pipefail\nnode() { printf '%s\\n' "$FIXTURE_NEXT_VERSION"; }\nnext_version="$FIXTURE_NEXT_VERSION"\n${command}\n`,
      });
      expect(result.status === 0).toBe(actual === "16.4.5");
    }
  });

  it.each([
    { auditExit: "0", restoreVersion: "10.12.1", passes: true },
    { auditExit: "1", restoreVersion: "10.12.1", passes: false },
    { auditExit: "0", restoreVersion: "11.25.0", passes: false },
  ])("fails closed and restores the normal toolchain: %j", ({ auditExit, restoreVersion, passes }) => {
    expect(sourceValidation).toBeTruthy();
    const result = spawnSync("bash", ["-s"], {
      encoding: "utf8",
      env: {
        ...process.env, PNPM_VERSION: "10.12.1", PNPM_AUDIT_VERSION: "11.25.0",
        GITHUB_WORKSPACE: "/synthetic-workspace", AUDIT_EXIT: auditExit, RESTORE_VERSION: restoreVersion,
        NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL: "https://d2c0gdzoj8l46h.cloudfront.net",
        NEXT_PUBLIC_STATIC_ASSET_BASE_URL: "https://d2c0gdzoj8l46h.cloudfront.net/static-assets",
        NEXT_PUBLIC_PLATFORM_API_BASE_URL: apiBase,
      },
      input: `
        active_version=10.12.1
        corepack() {
          if [ "$2" = "pnpm@11.25.0" ]; then active_version=11.25.0;
          else active_version="$RESTORE_VERSION"; fi
        }
        pnpm() {
          if [ "$1" = exec ] || [ "$1" = test ]; then
            test -z "\${NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL+x}" || return 96
            test -z "\${NEXT_PUBLIC_STATIC_ASSET_BASE_URL+x}" || return 97
          fi
          if [ "$1" = test ]; then
            test -z "\${NEXT_PUBLIC_PLATFORM_API_BASE_URL+x}" || return 98
          else
            test "$NEXT_PUBLIC_PLATFORM_API_BASE_URL" = "${apiBase}" || return 99
          fi
          if [ "$1" = "--version" ]; then printf '%s\\n' "$active_version";
          else printf 'command:%s version:%s\\n' "$1" "$active_version"; fi
        }
        node() {
          test "$active_version" = 11.25.0 || return 90
          test "$1" = "$GITHUB_WORKSPACE/runtime/scripts/ci/security-audit-policy.mjs" || return 91
          test "$2" = --collect || return 92
          test "$3" = "$GITHUB_WORKSPACE/runtime" || return 93
          test "$PWD" = "$4" && test -d "$4" || return 94
          test "$PNPM_CONFIG_FETCH_TIMEOUT" = 300000 || return 95
          printf 'audit:11.25.0 isolated\\n'
          return "$AUDIT_EXIT"
        }
        ${sourceValidation}
        test "$NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL" = https://d2c0gdzoj8l46h.cloudfront.net
        test "$NEXT_PUBLIC_STATIC_ASSET_BASE_URL" = https://d2c0gdzoj8l46h.cloudfront.net/static-assets
        test "$NEXT_PUBLIC_PLATFORM_API_BASE_URL" = "${apiBase}"
      `,
    });
    expect(result.stdout).toContain("audit:11.25.0 isolated");
    if (passes) {
      expect(result.status).toBe(0);
      expect(result.stdout).toContain("command:lint version:10.12.1");
      expect(result.stdout).toContain("command:test version:10.12.1");
    } else {
      expect(result.status).not.toBe(0);
      expect(result.stdout).not.toContain("command:lint");
    }
  });
});

describe("game frame production input", () => {
  it("requires, validates and reads back the build origin at all three stages", () => {
    expect(workflow).toContain("NEXT_PUBLIC_GAME_ORIGIN: ${{ inputs.game_origin }}");
    expect(workflow).toMatch(/game_origin:\n\s+description:.*\n\s+required: true\n\s+type: string/);
    expect(workflow).toContain('test "$NEXT_PUBLIC_SITE_URL" = "https://ori-poke.com"');
    expect(workflow).toContain('test "$NEXT_PUBLIC_GAME_ORIGIN" = "https://game.ori-poke.com"');
    expect(workflow).toContain("game_origin: process.env.NEXT_PUBLIC_GAME_ORIGIN");
    expect(workflow.match(/artifact-manifest.json.*\.game_origin.*NEXT_PUBLIC_GAME_ORIGIN/g)).toHaveLength(3);
  });
});

describe("production artifact site URL authority", () => {
  it("requires an explicit non-secret input without a domain default", () => {
    expect(workflow).toMatch(/site_url:\n\s+description:.*\n\s+required: true\n\s+type: string/);
    expect(workflow).toContain("NEXT_PUBLIC_SITE_URL: ${{ inputs.site_url }}");
    expect(workflow).not.toMatch(/\bdefault:/);
    expect(validation).toBeTruthy();
    expect(validation).not.toContain("${{");
    expect(workflow).toContain("site_url: process.env.NEXT_PUBLIC_SITE_URL");
    expect(workflow).toContain(`NEXT_PUBLIC_PLATFORM_API_BASE_URL: ${apiBase}`);
  });

  it.each(["https://example.com", "https://shop.example.org", "https://example.com:8443"])(
    "accepts canonical HTTPS origin %s without a brand allowlist", (value) => {
      expect(validation).toBeTruthy();
      expect(validate(value).status).toBe(0);
    },
  );

  it.each([
    undefined, "", " ", "example.com", apiBase, "http://example.com",
    "https://", "https://example.com/", "https://example.com/path",
    "https://example.com?x=1", "https://example.com#fragment",
    "https://example.com?", "https://example.com#",
    "https://user:password@example.com", "https://@example.com",
    " https://example.com", "https://example.com\n", "https://exam\tple.com",
    "HTTPS://example.com", "https://EXAMPLE.com", "https://example.com:443",
    "https:example.com", "https://example.com\\path",
    "https://example.com/..", "https://%65xample.com",
    "$(touch /tmp/invalid-site-url)", "https://example.com; echo injected",
  ])("rejects non-origin or non-canonical input %j", (value) => {
    expect(validation).toBeTruthy();
    expect(validate(value).status).not.toBe(0);
  });
});

const appNameValidation = workflow.match(
  /- name: Validate production app name\n[\s\S]*?node --input-type=module <<'NODE'\n([\s\S]*?)\n          NODE/,
)?.[1];
const manifestScript = workflow.match(
  /node --input-type=module <<'NODE'\n(          import \{ writeFileSync, readFileSync \}[\s\S]*?)\n          NODE/,
)?.[1];

function validateAppName(value?: string) {
  const env = { ...process.env };
  delete env.NEXT_PUBLIC_APP_NAME;
  if (value !== undefined) env.NEXT_PUBLIC_APP_NAME = value;
  return spawnSync(process.execPath, ["--input-type=module"], {
    input: appNameValidation,
    encoding: "utf8",
    env,
  });
}

describe("production artifact application name authority", () => {
  it("uses a required non-secret dispatch input for the build and validates before building", () => {
    expect(workflow).toMatch(/app_name:\n\s+description:.*\n\s+required: true\n\s+type: string/);
    expect(workflow).toContain("NEXT_PUBLIC_APP_NAME: ${{ inputs.app_name }}");
    expect(workflow).not.toMatch(/(?:vars|secrets)\./);
    expect(appNameValidation).toBeTruthy();
    expect(appNameValidation).not.toContain("${{");
    expect(workflow.indexOf("- name: Validate production app name"))
      .toBeLessThan(workflow.indexOf("- name: Set up exact pnpm and frozen dependencies"));
    expect(workflow.indexOf("- name: Validate production app name"))
      .toBeLessThan(workflow.indexOf("- name: Build exact production application"));
    const build = workflow.match(/- name: Build exact production application([\s\S]*?)(?=      - name:)/)?.[1];
    expect(build).toContain("pnpm build");
    expect(build).toContain("NEXT_PUBLIC_GTM_ID: GTM-5DQRPNN2");
    expect(workflow).toContain('echo "- NEXT_PUBLIC_APP_NAME: $NEXT_PUBLIC_APP_NAME"');
  });

  it.each([undefined, "", " ", "\t\n"])("fails closed for missing or blank name %j", (value) => {
    expect(appNameValidation).toBeTruthy();
    const result = validateAppName(value);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("NEXT_PUBLIC_APP_NAME is required");
  });

  it.each(["オリポケ", "Another Store", 'Store "A" & B', "$(false); `false`"])(
    "preserves the exact public value %j in existing manifest metadata", (appName) => {
      expect(appNameValidation).toBeTruthy();
      expect(validateAppName(appName).status).toBe(0);
      expect(manifestScript).toBeTruthy();
      const root = mkdtempSync(join(tmpdir(), "storefront-app-name-"));
      try {
        mkdirSync(join(root, "storefront-release"));
        const env = { ...process.env };
        for (const name of [
          "BUILD_ID", "BUILD_UTC", "CLIENT_PIN", "FILE_MANIFEST_SHA", "GIT_TREE",
          "NEXT_VERSION_ACTUAL", "NODE_VERSION", "PNPM_VERSION", "PUBLIC_OPENAPI_PIN",
          "SOURCE_SHA", "TESTKIT_PIN", "WORKFLOW_SHA",
        ]) env[name] = `fixture-${name}`;
        Object.assign(env, {
          SOURCE_SHA: "0d81ef59f6867fe806c0efcb0b2c77ea1d05ad7b",
          WORKFLOW_SHA: "b".repeat(40),
          RUNNER_TEMP: root, NEXT_PUBLIC_APP_NAME: appName, NEXT_PUBLIC_GAME_ORIGIN: "https://game.example.com",
          NEXT_PUBLIC_SITE_URL: "https://example.com", NEXT_PUBLIC_PLATFORM_API_BASE_URL: apiBase,
          NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL: "https://d2c0gdzoj8l46h.cloudfront.net",
          NEXT_PUBLIC_STATIC_ASSET_BASE_URL: "https://d2c0gdzoj8l46h.cloudfront.net/static-assets",
        });
        const provenance = {
          source_sha: env.SOURCE_SHA, contract_version: "2.0.0-alpha.43", contract_artifact_id: "11349442812",
          contract_manifest_sha256: "1951edf44ef275e3c9bf85ac0ce1417a27bc64e982a607d0a72e49186eb09e74",
          contract_manifest_path: "vendor/oripa/CONTRACT-20261005/artifact-manifest.json",
          platform_runtime_source_sha: "4b7d00e8e31223136cd0b70134916d091dfea6cb",
          platform_authority_merge_sha: "48639e9cdc44e43534e45dbbb1b6eeb1bfc7d591",
          contract_archive_sha256: "53fb939978eabbf9b636369b15c81369d18305890891715f7bbd864e9b197d14",
          platform_source_sha: "0ce41ab473fd5a4fb44773041ae097ffb40b14ce",
          client_pin: "2.0.0-alpha.43", testkit_pin: "2.0.0-alpha.43", public_openapi_pin: "2.0.0-alpha.39",
          client_sha256: "9f14026a53d24413d860975d5c012988a5381771600b81e8309e5119a10792b0",
          testkit_sha256: "d5bb5b0d785437e0f400b369ff97663a6c69d4a329c1b82710017087a92af9fb",
          public_openapi_sha256: "37cdeb7a214d42f0f69458d578a81c5c7869132e2a6cbd02ca8d150f1abf6faa",
        };
        writeFileSync(join(root, "contract-provenance.json"), JSON.stringify(provenance));
        mkdirSync(join(root, ".next"));
        writeFileSync(join(root, ".next/gtm-build-observation.json"), JSON.stringify({
          gtm_id: "GTM-5DQRPNN2", gtm_enabled: true, build_id: env.BUILD_ID,
        }));
        const result = spawnSync(process.execPath, ["--input-type=module"], {
          cwd: root, input: manifestScript, encoding: "utf8", env,
        });
        expect(result.stderr).toBe("");
        expect(result.status).toBe(0);
        const manifest = JSON.parse(readFileSync(join(root, "storefront-release", "artifact-manifest.json"), "utf8"));
        expect(manifest).toMatchObject({
          ...provenance,
          game_origin: env.NEXT_PUBLIC_GAME_ORIGIN, app_name: appName, site_url: "https://example.com", architecture: "linux/arm64",
          source_sha: env.SOURCE_SHA, git_tree: env.GIT_TREE, workflow_sha: env.WORKFLOW_SHA,
          build_id: env.BUILD_ID, build_utc: env.BUILD_UTC, file_manifest_sha256: env.FILE_MANIFEST_SHA,
          gtm_id: "GTM-5DQRPNN2", gtm_enabled: true,
          platform_api_base: apiBase,
          asset_public_base_url: env.NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL,
          static_asset_base_url: env.NEXT_PUBLIC_STATIC_ASSET_BASE_URL,
        });
        writeFileSync(join(root, "contract-provenance.json"), JSON.stringify({
          ...provenance, source_sha: "342341a82131a7f80a4e7508172f1e764ec7ad84",
        }));
        const mismatch = spawnSync(process.execPath, ["--input-type=module"], {
          cwd: root, input: manifestScript, encoding: "utf8", env,
        });
        expect(mismatch.status).not.toBe(0);
        expect(mismatch.stderr).toContain("Contract provenance source mismatch");
        writeFileSync(join(root, "contract-provenance.json"), JSON.stringify(provenance));
        delete env.NEXT_PUBLIC_APP_NAME;
        expect(spawnSync(process.execPath, ["--input-type=module"], {
          cwd: root, input: manifestScript, encoding: "utf8", env,
        }).status).not.toBe(0);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  );

  it("compares public inputs with the manifest before publication and after re-download", () => {
    for (const name of ["Verify package before publication", "Verify re-download and ARM64 runtime"]) {
      const step = workflow.split(`- name: ${name}`)[1]?.split("      - name:")[0];
      expect(step).toContain(`test "$(node -p "require('./artifact-manifest.json').app_name")" = "$NEXT_PUBLIC_APP_NAME"`);
      expect(step).toContain(`test "$(node -p "require('./artifact-manifest.json').site_url")" = "$NEXT_PUBLIC_SITE_URL"`);
    }
  });
});

const dynamicBase = "https://d2c0gdzoj8l46h.cloudfront.net";
const staticBase = `${dynamicBase}/static-assets`;
const cdnValidation = workflow.match(
  /- name: Validate production CDN inputs and resolver\n[\s\S]*?node --experimental-strip-types --input-type=module <<'NODE'\n([\s\S]*?)\n          NODE/,
)?.[1];
const bundleValidation = workflow.match(
  /- name: Verify CDN build output\n[\s\S]*?node --input-type=module <<'NODE'\n([\s\S]*?)\n          NODE/,
)?.[1];
const brandSmoke = workflow.match(/          const response = await fetch\("http:\/\/127.0.0.1:3299\/"\);[\s\S]*?(?=\n          NODE)/)?.[0];

function cdnEnvironment(dynamic?: string, fixed?: string) {
  const env = { ...process.env };
  delete env.NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL;
  delete env.NEXT_PUBLIC_STATIC_ASSET_BASE_URL;
  if (dynamic !== undefined) env.NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL = dynamic;
  if (fixed !== undefined) env.NEXT_PUBLIC_STATIC_ASSET_BASE_URL = fixed;
  return env;
}

// Only the 23 replaced files need historical metadata to reproduce #352 in a shallow checkout.
const originalGameVersion = "sha256-a69db1460a1bf7f9520fb8d82790c13553b5f09c84b08c5991ce4a4e4f3dd5b5";
const originalJpegs = new Map<string, [number, string]>([
  ["asobi/kouzan_houseki_pc_loop", [343296, "5dbd50d6b12d09b8120e19fbdf2440a7b9b1e90f5dcb45182170972a7bc9ec46"]],
  ["asobi/kouzan_houseki_sp_loop", [366351, "feadc1412173f715dec57e36322d893743beac10260224b3c9bf987ac05e90ae"]],
  ["asobi/kouzan_hyoshi_pc", [376413, "a6737276b2a97ab503b5ec5305715490e3d378c86c24013ba209545b21f48f21"]],
  ["asobi/kouzan_hyoshi_sp", [293108, "7621df9b76569aad1f7ea5ae880ff952cd2f072128a7bd0aea54b99f3a0617c9"]],
  ["asobi/kouzan_koudou_pc", [305995, "a0d09f7da7fae9f552f3b210500dc182eab34dfe2dfb5f811227317aab542ea5"]],
  ["asobi/kouzan_suisho_pc_loop", [350648, "f69416d41b656ef065bcce0d2303d1bb142a92cc9ebbc74c05336a6ed6c6eb19"]],
  ["asobi/kouzan_suisho_sp_loop", [348301, "522a30e2d8de5bab2f1bcf3486be97540f7f90611f2e5d5eaa9d71a728ef93fe"]],
  ["asobi/kouzan_takara_pc", [274971, "aceaa8c71f272f6cd934a7be4c08d60203237367c75bee577690ba83e514ada9"]],
  ["asobi/kouzan_takara_sp", [218953, "461c63ddab59e1e54f4602e19891c19ed416f9d4b8c9001a74220837345470d2"]],
  ["asobi/rush_hyoshi_pc", [337999, "ced3096a20468c0a3e97fd81b91e5cff820f774dfb2531b2027dcbb4233f381e"]],
  ["asobi/rush_hyoshi_sp", [325773, "520ea5a526b1b0b7a278e592dac36b1084a8903569dfda6960dcef2198985405"]],
  ["asobi/rush_kashi_pc", [202055, "61d39bf77101c84fe5361b4305a10ed687c4f6c7339b01e125b9cdd30e55bc85"]],
  ["asobi/rush_kashi_pc_loop", [403369, "107aae7a3017876173c55c0d7cb3a6e684d8c2cc4964f27ea3f45cd757695e15"]],
  ["asobi/rush_kashi_sp_loop", [445353, "bf7a70d31bffd42e5016c771595288440f3ad9160def5c9451aa6a14beb90784"]],
  ["asobi/rush_shiro_pc", [179591, "16a77f6e4a0620e90a59b112e13911e5330c65183991e1e2ee54ccf6fdabcb9a"]],
  ["asobi/rush_shiro_sp", [194653, "e6492bcc9d20d28931d4dc3210810b73eff2dfd35e24a779be6555f545201bb8"]],
  ["kouzan_s1", [78089, "7b403a361f2586ddd68b7fdda784f7357be82b57b6499518452b3e5af8e3729e"]],
  ["kouzan_s2", [69829, "d4c38a343640ef8e2c6ddb0f5193a967aa0fc2ba020165fd4b8ce46614b16168"]],
  ["kouzan_s3", [119496, "f0025cf0a9fc6ddaf81a9e34484566dd19c5638fdf8f444d14329130134c1c89"]],
  ["rush_ladder", [6829, "d9cda7b1c144a1c707f93edabeea3f9c5053da02c274aaebe3421dd138f8c351"]],
  ["rush_s1", [69180, "134bc1cb83140f7a069c87807d4f0920feb59642c11fbfe018d56efe4839f959"]],
  ["rush_s2", [66474, "ed87aecba2299a65f6943cf9dcff3fbd6f41087df5a281ddef7e44ac3732bfc8"]],
  ["rush_s3", [72572, "70b5dcb351c58a35c78cee9c49bffe3ea45aa909456e9bf7beb02a0b9322fea5"]],
]);

const webpGameVersion = "sha256-bb28481821da9657882fdc141321d632de59467120cdf2e1a936cd660d94d766";
const isHyoryu = (path: string) => /^game\/(?:(?:asobi\/|buhin\/logo_)?hyoryu|buhin\/h_)/.test(path);

function gameManifest(original: boolean) {
  const manifest = JSON.parse(readFileSync("src/lib/brand-assets.manifest.json", "utf8")) as
    typeof import("@/lib/brand-assets.manifest.json");
  // 氷竜の塔の18点を除くと、61点のときの一覧にバイト単位で戻る。
  manifest.version = webpGameVersion;
  manifest.files = manifest.files.filter((file) => !isHyoryu(file.relative_path));
  if (original) {
    manifest.version = originalGameVersion;
    for (const file of manifest.files) {
      if (!file.relative_path.startsWith("game/")) continue;
      const jpeg = originalJpegs.get(file.relative_path.slice(5, -5));
      if (jpeg) {
        file.relative_path = file.relative_path.replace(/\.webp$/, ".jpg");
        file.content_type = "image/jpeg";
        [file.byte_size, file.sha256] = jpeg;
      }
      file.object_key = `static-assets/brand/${manifest.version}/${file.relative_path}`;
    }
  }
  const bytes = `${JSON.stringify(manifest, null, 2)}\n`;
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(original
    ? "56e6df37ff35dde55b70e7f3ff8b3c554fed7a660d794a70b0f380c260c02bd1"
    : "d4fe090980ccbca317bdbc9bd13e0d0b0cda227f47350f4be47dd3252237b5be");
  return manifest;
}

describe("production CDN build authority", () => {
  it("requires both dispatch inputs and validates existing resolver prefixes before dependencies or build", () => {
    for (const name of ["asset_public_base_url", "static_asset_base_url"]) {
      expect(workflow).toMatch(new RegExp(`${name}:\\n\\s+description:.*\\n\\s+required: true\\n\\s+type: string`));
    }
    expect(workflow).toContain("NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL: ${{ inputs.asset_public_base_url }}");
    expect(workflow).toContain("NEXT_PUBLIC_STATIC_ASSET_BASE_URL: ${{ inputs.static_asset_base_url }}");
    expect(cdnValidation).toBeTruthy();
    expect(cdnValidation).not.toContain("${{");
    expect(workflow.indexOf("- name: Validate production CDN inputs and resolver"))
      .toBeLessThan(workflow.indexOf("- name: Set up exact pnpm and frozen dependencies"));
    const result = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module"], {
      input: cdnValidation, env: cdnEnvironment(dynamicBase, staticBase), encoding: "utf8",
    });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(brandAssetVersion).toBe("sha256-7b2226a39cfe27e5fc9005fa6e660906650798b573e21608393b47016add9e82");
    expect(workflow).toContain("sha256-9780b2265ceb442cfec5dae0713c50f30387bec3223b4046ed54f4fcea47bc45");
    expect(workflow).toContain("sha256-e14476bb46508a7f82edab331cda7fb1b3071bda8dc63b4be693466d7ab92d12");
    expect(workflow).toContain(brandAssetVersion);
    for (const file of ["logo.webp", "icons/favicon.ico", "sd_orika_egao.webp"]) {
      expect(brandAssetUrl(file, staticBase)).toBe(`${staticBase}/brand/sha256-5d603bd6eab81d6ddca776af3a5a875a9c4840859e1f57c054047f29f081df63/${file}`);
    }
    for (const file of ["sd_orika_touroku.webp", "sd_pokezou_coin.webp"]) {
      expect(brandAssetUrl(file, staticBase)).toBe(`${staticBase}/brand/sha256-6f32debad818f4907f5eb1593c8a7a0e31b2cc2edfb2f1f7f1d9f813f1e89c5d/${file}`);
    }
  });

  it.each([
    undefined, "", " ", "http://cdn.example.test", "https://cdn.example.test/", "https://cdn.example.test/path",
    "https://cdn.example.test?", "https://cdn.example.test?x=1", "https://cdn.example.test#", "https://cdn.example.test#fragment",
    "https://user:password@cdn.example.test", "https://@cdn.example.test", "https://cdn.example.test:443",
    " https://cdn.example.test", "https://cdn.example.test\n", "https://cdn.example.test\\path", "https://bad..example.test",
    "https://%63dn.example.test", "https://cdn.example.test/..", "$(false); `false`",
  ])("fails closed for malformed Dynamic origin %j", (dynamic) => {
    expect(cdnValidation).toBeTruthy();
    expect(spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module"], {
      input: cdnValidation, env: cdnEnvironment(dynamic, `${dynamic}/static-assets`), encoding: "utf8",
    }).status).not.toBe(0);
  });

  it.each([undefined, "", dynamicBase, `${staticBase}/`, `${staticBase}?`, `${staticBase}#`, `${staticBase}/..`, "https://other.example/static-assets"])(
    "fails closed for a missing or mismatched Static base %j", (fixed) => {
      expect(cdnValidation).toBeTruthy();
      expect(spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module"], {
        input: cdnValidation, env: cdnEnvironment(dynamicBase, fixed), encoding: "utf8",
      }).status).not.toBe(0);
    },
  );

  it("compares both manifest fields before tar creation, before upload and after exact-ID download", () => {
    for (const [field, variable] of [["asset_public_base_url", "NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL"], ["static_asset_base_url", "NEXT_PUBLIC_STATIC_ASSET_BASE_URL"]]) {
      expect(workflow).toContain(`${field}: process.env.${variable}`);
      const beforeTar = workflow.indexOf(`'/storefront-release/artifact-manifest.json').${field}`);
      expect(beforeTar).toBeGreaterThan(0);
      expect(beforeTar).toBeLessThan(workflow.indexOf('archive_name="luxe-pack-storefront-production-'));
      for (const name of ["Verify package before publication", "Verify re-download and ARM64 runtime"]) {
        expect(workflow.split(`- name: ${name}`)[1]?.split("      - name:")[0])
          .toContain(`test "$(node -p "require('./artifact-manifest.json').${field}")" = "$${variable}"`);
      }
    }
  });

  it.each([
    "valid", "valid-legacy", "payment27", "tampered-payment27", "candidate29", "tampered-candidate29",
    "card35", "tampered-card35", "wrong-card-key", "missing-card",
    "effects40", "tampered-effects40",
    "effects55", "tampered-effects55", "moved-pokezou",
    "games116", "tampered-games116", "moved-series",
    "original116", "original116-tampered", "original116-swapped", "original116-mixed",
    "games116-swapped", "games116-mixed",
    "games134", "games134-tampered", "games134-swapped", "games134-moved-prior", "games134-missing",
    "unknown-version", "missing-client", "missing-server", "moved-existing", "wrong-new-prefix", "duplicate-path",
  ])("checks compiled CDN literals in both bundle surfaces: %s", (mode) => {
    expect(bundleValidation).toBeTruthy();
    const root = mkdtempSync(join(tmpdir(), "storefront-cdn-bundle-"));
    try {
      mkdirSync(join(root, "src/lib"), { recursive: true });
      const original = mode.startsWith("original116");
      const withHyoryu = mode.startsWith("games134");
      const withGames = withHyoryu || original || mode.startsWith("games116") || ["tampered-games116", "moved-series"].includes(mode);
      const manifest = withGames && !withHyoryu ? gameManifest(original) : JSON.parse(readFileSync("src/lib/brand-assets.manifest.json", "utf8"));
      // Reconstruct each earlier manifest with its original immutable keys.
      if (!withGames) {
        manifest.version = "sha256-a43faa769f2abfb4903f6f99182ecc2fe741376b28388582444aec02ff9646ae";
        manifest.files = manifest.files.filter((file: { relative_path: string }) => !file.relative_path.startsWith("game/"));
      }
      const withEffects = withGames || ["effects40", "tampered-effects40", "effects55", "tampered-effects55", "moved-pokezou"].includes(mode);
      if (mode === "effects40" || mode === "tampered-effects40") {
        manifest.version = "sha256-9780b2265ceb442cfec5dae0713c50f30387bec3223b4046ed54f4fcea47bc45";
        manifest.files = manifest.files.filter((file: { relative_path: string }) =>
          !file.relative_path.startsWith("effects/") || file.relative_path.startsWith("effects/pokezou_"));
      }
      if (!withEffects) {
        manifest.version = "sha256-20f54ff39b4ae5e8d9a7272494fd9914df0f8835d780729f22ca1a3006566ac3";
        manifest.files = manifest.files.filter((file: { relative_path: string }) => !file.relative_path.startsWith("effects/"));
      }
      const flowFiles = ["sd_fukumaru_gacha.webp", "sd_orika_uketoru.webp"];
      if (!withEffects && !["card35", "tampered-card35", "wrong-card-key", "missing-card"].includes(mode)) {
        manifest.version = "sha256-3370b6a58282ca0d0f194c561f0ad8c07eded773629742953afbd169b28befd0";
        manifest.files = manifest.files.filter((file: { relative_path: string }) => !file.relative_path.startsWith("payments/card-"));
        if (!["candidate29", "tampered-candidate29"].includes(mode)) {
          manifest.version = "sha256-e14476bb46508a7f82edab331cda7fb1b3071bda8dc63b4be693466d7ab92d12";
          manifest.files = manifest.files.filter((file: { relative_path: string }) => !flowFiles.includes(file.relative_path));
        }
        if (!["candidate29", "tampered-candidate29", "payment27", "tampered-payment27"].includes(mode)) {
          manifest.version = "sha256-6f32debad818f4907f5eb1593c8a7a0e31b2cc2edfb2f1f7f1d9f813f1e89c5d";
          manifest.files = manifest.files.filter((file: { relative_path: string }) => !file.relative_path.startsWith("payments/"));
        }
      }
      if (mode === "valid-legacy") {
        manifest.version = "sha256-5d603bd6eab81d6ddca776af3a5a875a9c4840859e1f57c054047f29f081df63";
        manifest.files = manifest.files.filter((file: { relative_path: string }) => !["sd_orika_touroku.webp", "sd_pokezou_coin.webp"].includes(file.relative_path));
      }
      if (mode === "unknown-version") manifest.version = "sha256-" + "0".repeat(64);
      if (mode === "moved-existing") manifest.files[0].object_key = `static-assets/brand/${manifest.version}/${manifest.files[0].relative_path}`;
      if (mode === "wrong-new-prefix") manifest.files.find((file: { relative_path: string }) => file.relative_path === "sd_orika_touroku.webp").object_key = "static-assets/brand/wrong/sd_orika_touroku.webp";
      if (mode === "duplicate-path") manifest.files[1] = manifest.files[0];
      if (mode === "tampered-candidate29" || mode === "tampered-payment27") manifest.files[0].sha256 = "0".repeat(64);
      const visa = manifest.files.find((file: { relative_path: string }) => file.relative_path === "payments/card-visa.png");
      if (mode === "tampered-card35") visa.sha256 = "0".repeat(64);
      if (mode === "tampered-effects40") manifest.files.find((file: { relative_path: string }) => file.relative_path.startsWith("effects/")).sha256 = "0".repeat(64);
      if (mode === "tampered-effects55") manifest.files.find((file: { relative_path: string }) => file.relative_path === "effects/orika_niji.webp").sha256 = "0".repeat(64);
      if (withHyoryu) {
        const added = manifest.files.find((file: { relative_path: string }) => isHyoryu(file.relative_path));
        const prior = manifest.files.find((file: { relative_path: string }) => file.relative_path === "game/kouzan_s1.webp");
        if (mode === "games134-tampered") added.sha256 = "0".repeat(64);
        if (mode === "games134-swapped") manifest.version = webpGameVersion;
        if (mode === "games134-moved-prior") prior.object_key = prior.object_key.replace(webpGameVersion, manifest.version);
        if (mode === "games134-missing") manifest.files = manifest.files.filter((file: unknown) => file !== added);
      }
      if (withGames && !withHyoryu) {
        const game = manifest.files.find((file: { relative_path: string }) => file.relative_path.startsWith("game/"));
        const otherVersion = original ? webpGameVersion : originalGameVersion;
        if (mode.endsWith("-swapped")) manifest.version = otherVersion;
        if (mode.endsWith("-mixed")) game.object_key = game.object_key.replace(manifest.version, otherVersion);
        if (mode === "tampered-games116" || mode === "original116-tampered") game.sha256 = "0".repeat(64);
      }
      if (mode === "moved-series") {
        const original = manifest.files.find((file: { relative_path: string }) => file.relative_path === "effects/orika_niji.webp");
        original.object_key = `static-assets/brand/${manifest.version}/${original.relative_path}`;
      }
      if (mode === "moved-pokezou") {
        const original = manifest.files.find((file: { relative_path: string }) => file.relative_path === "effects/pokezou_ramen.webp");
        original.object_key = `static-assets/brand/${manifest.version}/${original.relative_path}`;
      }
      if (mode === "wrong-card-key") visa.object_key = visa.object_key.replace(manifest.version, "wrong");
      if (mode === "missing-card") manifest.files = manifest.files.filter((file: unknown) => file !== visa);
      writeFileSync(join(root, "src/lib/brand-assets.manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
      for (const [surface, omitted] of [["static", "missing-client"], ["server", "missing-server"]]) {
        mkdirSync(join(root, `.next/${surface}`), { recursive: true });
        writeFileSync(join(root, `.next/${surface}/bundle.js`), mode === omitted ? '"/brand/logo.webp"' : `${JSON.stringify(dynamicBase)};${JSON.stringify(staticBase)};`);
      }
      const result = spawnSync(process.execPath, ["--input-type=module"], {
        cwd: root, input: bundleValidation, env: cdnEnvironment(dynamicBase, staticBase), encoding: "utf8",
      });
      const valid = ["valid", "valid-legacy", "payment27", "candidate29", "card35", "effects40", "effects55", "games116", "original116", "games134"].includes(mode);
      expect(result.status === 0).toBe(valid);
      if (withGames && !valid) expect(result.stderr).toContain("Approved Brand manifest mismatch");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it.each(["valid", "local-only", "missing-favicon", "missing-assist", "wrong-url", "mixed-local"])("checks rendered Brand URLs without runtime CDN environment: %s", (mode) => {
    expect(brandSmoke).toBeTruthy();
    expect(workflow).toContain("env -u NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL -u NEXT_PUBLIC_STATIC_ASSET_BASE_URL -u NEXT_PUBLIC_GAME_ORIGIN pnpm exec next start");
    const files = ["logo.webp", "icons/favicon.ico", "sd_orika_egao.webp"];
    const html = files.map(file => {
      if (mode === "missing-favicon" && file === "icons/favicon.ico") return "";
      if (mode === "missing-assist" && file === "sd_orika_egao.webp") return "";
      if (mode === "local-only") return `<img src="/brand/${file}">`;
      const url = brandAssetUrl(file, staticBase);
      if (mode === "wrong-url" && file === "sd_orika_egao.webp") {
        return `<img src="${url.replace("/static-assets/", "/wrong-path/")}">`;
      }
      return `<img src="${url}">`;
    }).join("") + (mode === "mixed-local" ? '<img src="/brand/sd_orika_egao.webp">' : "");
    const result = spawnSync(process.execPath, ["--input-type=module"], {
      input: `globalThis.fetch = async () => ({ ok: true, text: async () => ${JSON.stringify(html)} });\n${brandSmoke}`,
      env: cdnEnvironment(dynamicBase, staticBase), encoding: "utf8",
    });
    expect(result.status === 0).toBe(mode === "valid");
  });
});
