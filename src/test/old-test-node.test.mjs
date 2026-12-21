import { describe, expect, it } from "vitest";
import { verifyRuntime } from "../../scripts/verify-old-test-node.mjs";

const input = () => ({ executable: "/opt/node/v22.24.0/bin/node", actualExecutable: "/opt/node/v22.24.0/bin/node",
  nodeVersion: "v22.24.0", nvmrc: "22.24.0\n",
  packageJson: { engines: { node: "22.24.0", pnpm: "10.12.1" }, packageManager: "pnpm@10.12.1" },
  versions: { next: "16.4.5", client: "2.0.0-alpha.64", testkit: "2.0.0-alpha.64" },
  manifest: { target: "old-test", node_version: "v22.24.0", pnpm_version: "10.12.1", next_version: "16.4.5",
    client_version: "2.0.0-alpha.64", testkit_version: "2.0.0-alpha.64", gtm_enabled: false, gtm_id: null } });

describe("OLD Test dedicated Node identity", () => {
  it("accepts matching absolute executable and new manifest", () => expect(verifyRuntime(input()).manifest_verified).toBe(true));
  it.each([
    ["2.0.0-alpha.63", "2.0.0-alpha.63"],
    ["2.0.0-alpha.63", "2.0.0-alpha.64"],
    ["2.0.0-alpha.64", "2.0.0-alpha.63"],
    ["2.0.0-alpha.62", "2.0.0-alpha.62"],
    ["2.0.0-alpha.62", "2.0.0-alpha.63"],
    ["2.0.0-alpha.63", "2.0.0-alpha.62"],
    ["2.0.0-alpha.61", "2.0.0-alpha.61"],
    ["2.0.0-alpha.61", "2.0.0-alpha.62"],
    ["2.0.0-alpha.62", "2.0.0-alpha.61"],
    ["2.0.0-alpha.60", "2.0.0-alpha.60"],
    ["2.0.0-alpha.60", "2.0.0-alpha.61"],
    ["2.0.0-alpha.61", "2.0.0-alpha.60"],
  ])("rejects unapproved Client %s and Testkit %s even with a matching manifest", (client, testkit) => {
    const value = input();
    Object.assign(value.versions, { client, testkit });
    Object.assign(value.manifest, { client_version: client, testkit_version: testkit });
    expect(() => verifyRuntime(value)).toThrow("dependency_version_mismatch");
  });
  it.each(["node", "/usr/bin/node-22"])("rejects a different executable %s", (executable) => {
    expect(() => verifyRuntime({ ...input(), executable })).toThrow("node_executable_mismatch");
  });
  it.each(["16.4.2", "16.4.6"])("rejects non-approved Next %s even with a matching manifest", next => {
    const value = input(); value.versions.next = next; value.manifest.next_version = next;
    expect(() => verifyRuntime(value)).toThrow("dependency_version_mismatch");
  });
  it("rejects the old running Node", () => expect(() => verifyRuntime({ ...input(), nodeVersion: "v22.23.5" })).toThrow("node_version_mismatch"));
  it.each([ ["node_version", "v22.23.5"], ["gtm_enabled", true], ["gtm_id", "GTM-TEST"],
    ["client_version", "2.0.0-alpha.51"], ["target", "production"] ])("rejects incompatible manifest %s", (key, value) => {
    const valueSet = input(); valueSet.manifest[key] = value;
    expect(() => verifyRuntime(valueSet)).toThrow("manifest_toolchain_mismatch");
  });
});
