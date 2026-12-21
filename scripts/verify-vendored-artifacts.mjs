import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const root = process.cwd();
const vendor = path.join(root, "vendor/oripa/GAMECAT-20261219");
const alpha52Vendor = path.join(root, "vendor/oripa/LINE-ALPHA52-20261110");
const retainedVendor = path.join(root, "vendor/oripa/SHIPONLY-20260926");
const schemaVendor = path.join(root, "vendor/oripa/MIG-063B");
const bundleVersion = "2.0.0-alpha.64";
const predecessorBundleVersion = "2.0.0-alpha.63";
const publicApiVersion = "2.0.0-alpha.58";
const siteSchemaVersion = "2.0.0-alpha.23";
const sourceCommit = "f3f2ee3c04f42dafaaacf5bd6cf6e893de0d1897";
const expected = new Map([
  [
    "SHA256SUMS",
    "addf1b314c32a706618052478b1186d764e0de269b945d00df0fd29052e5c327"
  ],
  [
    "artifact-manifest.json",
    "3e4e3a97c0df39d7f74267eec6d6bf509c0a7d057f272b21749b3e0c6c912ec5"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.64.tgz",
    "90714ecbab6937f3e92d0faa92c91ba629d380526af0b73ba93937ea55cd0bb8"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.64.tgz",
    "445b62b0cc56ce1ef68f141113808e99181467ab376561d1f3e4a93afa0ebad8"
  ],
  [
    "public.openapi.json",
    "7a436155d16aa6dd058f4a2d1af8c53b72b94a07dec641941573c65f3974ce13"
  ]
]);
const alpha63Expected = new Map([
  [
    "SHA256SUMS",
    "fde83ef695612317e8b754a812208c15e2803f7a7597d9e486f893dec57e884a"
  ],
  [
    "artifact-manifest.json",
    "a9741dcd5e5eb0d36a038b0d7311efb6febb6f60f4145763acdf94996bd1cb4f"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.63.tgz",
    "0e1336e2f3c1c1cd57ac247e3366e93e7534f5636603793aa18773006f08f941"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.63.tgz",
    "4aae60e9c86a543270e9b845421b3c494885e481fccf4eeeeef0def4009f0ddb"
  ],
  [
    "public.openapi.json",
    "1d92a0d0b558ecfc6d552c4da7783408f00bfc7f9532061c59865c6fd1f99c54"
  ]
]);
const alpha63Vendor = path.join(root, "vendor/oripa/ORIPA-20261211");
for (const [file, digest] of alpha63Expected) {
  if (sha256(path.join(alpha63Vendor, file)) !== digest) throw new Error(`Retained alpha.63 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha63Vendor).sort(), [...alpha63Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.63 inventory mismatch");
}
const alpha62Expected = new Map([
  [
    "SHA256SUMS",
    "cdae31dd28cae9996199230aa4b0490754e22c4c0395d099d6b509d0b42ed201"
  ],
  [
    "artifact-manifest.json",
    "8f77ff7129b2768328ad00974a5445306817a3d0bd3c1e3eb712b978dfd61d5a"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.62.tgz",
    "a98414f41d4d864fbe15bd799ab40f02c375072fa99f5c7cd97dfb5fe45af299"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.62.tgz",
    "3736343756575a7c09827ca2b18bfaa71e90fc7ec7ef1a0757b762def360c2de"
  ],
  [
    "public.openapi.json",
    "3abeaa9b649c17a84ec8390c43af58ad94161947697f61f6dca16078dba749de"
  ]
]);
const alpha62Vendor = path.join(root, "vendor/oripa/GRADEATDRAW-20261214");
for (const [file, digest] of alpha62Expected) {
  if (sha256(path.join(alpha62Vendor, file)) !== digest) throw new Error(`Retained alpha.62 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha62Vendor).sort(), [...alpha62Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.62 inventory mismatch");
}
const gradeManifest = JSON.parse(readFileSync(path.join(alpha62Vendor, "artifact-manifest.json"), "utf8"));
if (gradeManifest.bundle.release_mode !== "contract-breaking" || gradeManifest.public_openapi.breaking_change !== true) {
  throw new Error("Invalid retained grade contract classification");
}
const alpha61Expected = new Map([
  [
    "SHA256SUMS",
    "dce4eeb58caab4a49e6e5a59f2f7b29afadf36d456a16fcf9e03e4c08a0e69dd"
  ],
  [
    "artifact-manifest.json",
    "7a3edfbb6539fc1c5d4c03a75e01556284700743f6a1e7021e33a8203fbff0a2"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.61.tgz",
    "d6c9ae61e07c80ba35c92f679a7feeb587711992831f22e2edb5e3fc2ebc100e"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.61.tgz",
    "49c7809310f9ee8475a2e66b3915e0f38777c738ed93dcdb2a5be4479864450f"
  ],
  [
    "public.openapi.json",
    "aab2dcf346e406b64691a22162b1598390177e52e836c5d1747140c70add34c9"
  ]
]);
const alpha61Vendor = path.join(root, "vendor/oripa/EFFECTGRADE-20261214");
for (const [file, digest] of alpha61Expected) {
  if (sha256(path.join(alpha61Vendor, file)) !== digest) throw new Error(`Retained alpha.61 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha61Vendor).sort(), [...alpha61Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.61 inventory mismatch");
}
const alpha60Expected = new Map([
  [
    "SHA256SUMS",
    "d1a657b56e9bae70dfa389f68346fede2b69ec6c7e943073e78349ce2710e524"
  ],
  [
    "artifact-manifest.json",
    "3ed4d1a9479176fd326871ad9da14ccbd72d5373e4ff6e32f6c1ec6a993e7dea"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.60.tgz",
    "41cf36136a05c02f01a4bd56b64292fd173854a6bd6d6b5832b847cc7a43194a"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.60.tgz",
    "6f88ea66cabfada500e6781ef6a2dcd94219d918f280304d8e9395b24f9ec6ff"
  ],
  [
    "public.openapi.json",
    "7bbc4a3a04f144bf00959709230151195230379e406e63e7a0c3bb76df7eb5bd"
  ]
]);
const alpha60Vendor = path.join(root, "vendor/oripa/GUIDE-20261208");
for (const [file, digest] of alpha60Expected) {
  if (sha256(path.join(alpha60Vendor, file)) !== digest) throw new Error(`Retained alpha.60 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha60Vendor).sort(), [...alpha60Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.60 inventory mismatch");
}
const alpha59Expected = new Map([
  [
    "SHA256SUMS",
    "97d809a23339dada4b05b953d9b23e05dc6a664b1c1ca8eede7b1a626774a6ce"
  ],
  [
    "artifact-manifest.json",
    "be9e4becf58e858c3570fe1065d7a3f1cf93fed5e7c453a3d444da1f30fdda85"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.59.tgz",
    "80477dfee6493bfbb5141b8cc81cd200b3e1850d39024bdf4cfc92a14a2beb7a"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.59.tgz",
    "7895a24856e700404d2b8710b69537a1259836110081017e9c43402886bc6df7"
  ],
  [
    "public.openapi.json",
    "99e9bea0900edd062cea1a1017274002357ca73dfddc104f419585bb49817cc6"
  ]
]);
const alpha59Vendor = path.join(root, "vendor/oripa/LINESUB-20261204");
for (const [file, digest] of alpha59Expected) {
  if (sha256(path.join(alpha59Vendor, file)) !== digest) throw new Error(`Retained alpha.59 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha59Vendor).sort(), [...alpha59Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.59 inventory mismatch");
}
const alpha57Expected = new Map([
  [
    "SHA256SUMS",
    "121932bde71db733c6e36ebb4cb3b007f49a6d3f029bbc61feebeece41773948"
  ],
  [
    "artifact-manifest.json",
    "cf1b5d0b60877b881e951baa4d88b160d63847af61acb6e60b23272a0190db00"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.57.tgz",
    "4ffe0e7691ade9a029df3626fd6e29315b61b9b4e09d11bf912c727fc79e080c"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.57.tgz",
    "f9c867bfde978fba838d8a663874d441c8aab921e6079188f067c7dfab0e4d45"
  ],
  [
    "public.openapi.json",
    "a880f2fb866b230c39d4781048b87dc81f511360cbdc0104e2bd135d8878d2c5"
  ]
]);
const alpha57Vendor = path.join(root, "vendor/oripa/STABILIZATION-20261201");
for (const [file, digest] of alpha57Expected) {
  if (sha256(path.join(alpha57Vendor, file)) !== digest) throw new Error(`Retained alpha.57 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha57Vendor).sort(), [...alpha57Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.57 inventory mismatch");
}
const alpha56Expected = new Map([
  [
    "SHA256SUMS",
    "8bf1df43a9ba812934e031c6737d7634950cf361bff5b53d243e3aa6394f8685"
  ],
  [
    "artifact-manifest.json",
    "ca4b577f9c25d33269a002f2899ddd72498678aaf666417e628d5ed59b12531b"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.56.tgz",
    "86f1a7b3a4495993ba4d3c9c366d00b0f2b443eebc8cfb02dd2f0a10d4686220"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.56.tgz",
    "91626babe41664d03a3eb6d5eca1f6a822406cc5267a48496b9dc2dc0acaeaf6"
  ],
  [
    "public.openapi.json",
    "a880f2fb866b230c39d4781048b87dc81f511360cbdc0104e2bd135d8878d2c5"
  ]
]);
const alpha56Vendor = path.join(root, "vendor/oripa/PAYMENT-PENDING-NOTICE-20261125");
for (const [file, digest] of alpha56Expected) {
  if (sha256(path.join(alpha56Vendor, file)) !== digest) throw new Error(`Retained alpha.56 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha56Vendor).sort(), [...alpha56Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.56 inventory mismatch");
}
const alpha55Expected = new Map([
  [
    "SHA256SUMS",
    "58fd9d86624c1cd6203ef8d7326510f7e76c003f2e00c8c47491ea7ecc086fa7"
  ],
  [
    "artifact-manifest.json",
    "1b819d2401ef23bb19fa0747eec5419b703082809fba35853dbe9267911cca2d"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.55.tgz",
    "f1cb940e1e712fc7e2d41d3a63595d289fc084d4299205454169972dd6e2e6b6"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.55.tgz",
    "3d94069ddeeba8fa59ccc893d07fde59731544cec8d3ad7f8a85af4f2c887cac"
  ],
  [
    "public.openapi.json",
    "c6b772ec130d18e2293cd0d23b44a7aa922abcf91ffeedc868e519e58bc626a1"
  ]
]);
const alpha55Vendor = path.join(root, "vendor/oripa/STRIPE-CARD-20261125");
for (const [file, digest] of alpha55Expected) {
  if (sha256(path.join(alpha55Vendor, file)) !== digest) throw new Error(`Retained alpha.55 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha55Vendor).sort(), [...alpha55Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.55 inventory mismatch");
}
const alpha54Expected = new Map([
  [
    "SHA256SUMS",
    "b214c82d2aef8516e4e12dee6fe7f0e921694da2e7d84d0e63e8abcde80dc7ef"
  ],
  [
    "artifact-manifest.json",
    "a7cf5e66d5e9ca883a35a90fc7c99716cc63a8d9d0198449dab67a1f9d36f3ab"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.54.tgz",
    "5e67bb1dfad593a735d132eb646673c87406209ce8bd19aa049a71a432bf1a91"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.54.tgz",
    "f98f313c3d1441f46bc66f97f4d89555a1b6f7bb74a4b89bd2f7add8eba65eb2"
  ],
  [
    "public.openapi.json",
    "e78444e7671b3bc5a21d0702a298965ec43c3bfc9690941081f599c048b739ac"
  ]
]);
const alpha54Vendor = path.join(root, "vendor/oripa/LINE-FRIEND-CV-20261120");
for (const [file, digest] of alpha54Expected) {
  if (sha256(path.join(alpha54Vendor, file)) !== digest) throw new Error(`Retained alpha.54 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha54Vendor).sort(), [...alpha54Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.54 inventory mismatch");
}
const alpha53Expected = new Map([
  [
    "artifact-manifest.json",
    "0dc74f7217b8ae72eb64fc405efc5b3aca051bde82c7282222fef4defd38a2c4"
  ],
  [
    "SHA256SUMS",
    "0458d887410b0f55a441f80737702507b572bbda57f1162933b8151878487071"
  ],
  [
    "public.openapi.json",
    "73892b2b3a99564d7a84a73c52a30590706afc1167ba0ad79823d51d38aeebf7"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.53.tgz",
    "ea25f983550d9c91d4782d571f8a854712de9939a809f9b853702a07184de131"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.53.tgz",
    "ae71263d21fd0e30943649f85147dd3ee72e021bfdce401dff13b303c9f15f00"
  ]
]);
const alpha53Vendor = path.join(root, "vendor/oripa/PAIDY-20261124");
for (const [file, digest] of alpha53Expected) {
  if (sha256(path.join(alpha53Vendor, file)) !== digest) throw new Error(`Retained alpha.53 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha53Vendor).sort(), [...alpha53Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.53 inventory mismatch");
}
const alpha52Expected = new Map([
  [
    "artifact-manifest.json",
    "72bd3b18fb36bac68b948e4f936a7b64fce03cc1de95df1b3eedc826e54cee54"
  ],
  [
    "SHA256SUMS",
    "f5574339a423a75eeaacd73bd702071217dd89438a16fad4ec01f2611e4bdef0"
  ],
  [
    "public.openapi.json",
    "74101c0195be55d8ad63be342e009814d958d4160eb3d1bd75686965765b8c9a"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.52.tgz",
    "1f436091bc3c2a7dbb284a1275d61a053bb372d7134ef425f14427691c330341"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.52.tgz",
    "c154643dc017a861a451baf0f7c3ec223aa5be21ecf54109bad925b2fa8e5f5d"
  ]
]);
const alpha51Expected = new Map([
  [
    "artifact-manifest.json",
    "2ab973443a4db6306a516944502da0ba2c3427167611c674c58be0ec6f7de502"
  ],
  [
    "SHA256SUMS",
    "a8de5320cc027c14563d95e6994a0006ec89ab3ed52991f5a272d3dc7501f622"
  ],
  [
    "public.openapi.json",
    "3e7a91d456250cccdf4be0b5874970f6ecac32d9a853fce1b29ef0a594376795"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.51.tgz",
    "bf58fc8c31e5d423bd5e50ec2265d0e09e13a32ce10fe716559e1930abdfce3f"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.51.tgz",
    "f5654b8b6ec12d0063ee11a549fae9f6b52bcc34605e0baa6c9233c600fe5e7a"
  ]
]);
const alpha51Vendor = path.join(root, "vendor/oripa/PAIDY-ALPHA51-20261106");
for (const [file, digest] of alpha51Expected) {
  if (sha256(path.join(alpha51Vendor, file)) !== digest) throw new Error(`Retained alpha.51 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha51Vendor).sort(), [...alpha51Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.51 inventory mismatch");
}
const alpha50Expected = new Map([
  [
    "artifact-manifest.json",
    "bbf4284afc47d912a13b039b7a3168fc09ae58ace682c005ef46d852e0b9c44a"
  ],
  [
    "SHA256SUMS",
    "810cfffdbfe5e6e43a9883cfdc5c7f9ac47c4bca45fb5d381d1eb7efbf96eded"
  ],
  [
    "public.openapi.json",
    "c5cbb72aa0b5a2fa8a76d9e034ae223d2209ea468dcba68de8a8dad2b58eb2a3"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.50.tgz",
    "ce09af8175331cb534f031987770744109ccd422f966c367f9c2038a0dda98c3"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.50.tgz",
    "369aad933f312e00a2e6d121cb44d8ee4054e03c46b053c5f4e1f3b5cd955ee9"
  ]
]);
const alpha50Vendor = path.join(root, "vendor/oripa/EXCHANGEONLY-ALPHA50-20261104");
for (const [file, digest] of alpha50Expected) {
  if (sha256(path.join(alpha50Vendor, file)) !== digest) throw new Error(`Retained alpha.50 digest mismatch: ${file}`);
}
if (!isDeepStrictEqual(readdirSync(alpha50Vendor).sort(), [...alpha50Expected.keys(), "PROVENANCE.md"].sort())) {
  throw new Error("Retained alpha.50 inventory mismatch");
}
const alpha48Expected = new Map([
  [
    "artifact-manifest.json",
    "9affb95def4858a748a5343614dcdf4d8e0ca20705d5d227cc48e976f01df60f"
  ],
  [
    "SHA256SUMS",
    "92342a985f99c1553e6301606ca4e2aee7dc727830b4e26420a1eb41672bdfb5"
  ],
  [
    "public.openapi.json",
    "4b6ecc4f85aefac18614075d61e3d54e70736457f1a1348cb9d9963e09dfed76"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.48.tgz",
    "a3748e6ba084baf78a67c9927cf160d5c555eaed906597d13457c75de1cb251a"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.48.tgz",
    "37b23c6378c79c7553ca52da58f389ecf8e5ca01d78483a97141e716920a2ceb"
  ]
]);
for (const [file, digest] of alpha48Expected) {
  if (sha256(path.join(root, "vendor/oripa/CLOSURE-ALPHA48-20261028", file)) !== digest) throw new Error(`Retained alpha.48 digest mismatch: ${file}`);
}
const alpha47Expected = new Map([
  [
    "artifact-manifest.json",
    "e1d576f61611bfeea4011122736f443cbfd4320e198cb01a73aa5d714a947c5d"
  ],
  [
    "SHA256SUMS",
    "a686c636d8ce0b44d5f2d98ff15fa6c0fa018ddbf8ba0f4a5634e5865107e905"
  ],
  [
    "public.openapi.json",
    "0a8c6ee14b1be629c251b76d78e33b48f2fcf320941415aa23c81d4923db440d"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.47.tgz",
    "0e90f5089858cb7f7a1c059d2e2bae737f4f98053334ab0e2757e0c81e27c7c6"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.47.tgz",
    "ae7819086c412f2540a52872b9ddf4d8ed02aedf7e7f98ec374585ca92909328"
  ]
]);
for (const [file, digest] of alpha47Expected) {
  if (sha256(path.join(root, "vendor/oripa/PAY234-ALPHA47-20261028", file)) !== digest) throw new Error(`Retained alpha.47 digest mismatch: ${file}`);
}
const retainedExpected = new Map([
  [
    "SHA256SUMS",
    "fd6601d8e73abda53188d198f5a1a200bc545ca9143b67510f8bdef37a817c81"
  ],
  [
    "artifact-manifest.json",
    "b3c7d2a28c0c8332eeea90ac43876245baf4a1e4ce6b7d4f646124212d99f7ee"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.41.tgz",
    "3565505ed851df91a1ee4b9eeef1a94caae706a6b47725ef1472e5d5048f6f72"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.41.tgz",
    "56892eafca206e8f504144937169a7ed2974da6f14082347616abafda013bd59"
  ],
  [
    "public.openapi.json",
    "2ef9d4d085ad29e4073f6e963d93b68b9e1ecfd8000dc84a330a8a016f30be4b"
  ]
]);
const publishedPackages = new Map([
  ["@oripa/storefront-client", {
    file: "oripa-storefront-client-2.0.0-alpha.64.tgz",
    version: bundleVersion,
  }],
  ["@oripa/storefront-testkit", {
    file: "oripa-storefront-testkit-2.0.0-alpha.64.tgz",
    version: bundleVersion,
  }],
]);
const referencedSiteSchema = {
  file: "oripa-site-schema-2.0.0-alpha.23.tgz",
  name: "@oripa/site-schema",
  sha256: "b4ca0ddb0ec8a6f4bda6dfec40fb5f3f5098a837160310be64de97cab36740c2",
  version: siteSchemaVersion,
};

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function archiveText(archive, entry) {
  return execFileSync("tar", ["-xOf", archive, entry], { encoding: "utf8" });
}

function archiveJson(archive, entry = "package/package.json") {
  return JSON.parse(archiveText(archive, entry));
}

for (const [file, digest] of expected) {
  if (sha256(path.join(vendor, file)) !== digest) throw new Error(`Artifact digest mismatch: ${file}`);
}
for (const [file, digest] of alpha52Expected) {
  if (sha256(path.join(alpha52Vendor, file)) !== digest) throw new Error(`Retained alpha.52 digest mismatch: ${file}`);
}
for (const [file, digest] of retainedExpected) {
  if (sha256(path.join(retainedVendor, file)) !== digest) throw new Error(`Retained alpha.41 digest mismatch: ${file}`);
}
for (const [file, digest] of [
  ["SHA256SUMS", "c7027c25f1a9c8070061ff75767e9483eef7732c9ab2240c7d787b89b6487fac"],
  ["artifact-manifest.json", "1951edf44ef275e3c9bf85ac0ce1417a27bc64e982a607d0a72e49186eb09e74"],
  ["oripa-storefront-client-2.0.0-alpha.43.tgz", "9f14026a53d24413d860975d5c012988a5381771600b81e8309e5119a10792b0"],
  ["oripa-storefront-testkit-2.0.0-alpha.43.tgz", "d5bb5b0d785437e0f400b369ff97663a6c69d4a329c1b82710017087a92af9fb"],
  ["public.openapi.json", "37cdeb7a214d42f0f69458d578a81c5c7869132e2a6cbd02ca8d150f1abf6faa"],
]) {
  if (sha256(path.join(root, "vendor/oripa/CONTRACT-20261005", file)) !== digest) throw new Error(`Retained alpha.43 digest mismatch: ${file}`);
}
for (const [file, digest] of [
  ["SHA256SUMS", "587c17804f4c3a45acfcbf58cf280a68a390760a716d5ab0704449b44de8ad77"],
  ["artifact-manifest.json", "1b12edfd6ddf54fca221a45cd3be4181861f5b49b3b8eba2f5c5aba45b42c692"],
  ["oripa-storefront-client-2.0.0-alpha.44.tgz", "49d8026b1bc21f641b3c36f53f88cb0b620d7e45dd80ad9e7d95e5124001ce80"],
  ["oripa-storefront-testkit-2.0.0-alpha.44.tgz", "0b7865beacc4a37202549b0b30d2068f4db1ea84c28bd9628e8be5094d15d99e"],
  ["public.openapi.json", "0041ff6a99f4bfb9c162a434d14c8924aa6763e8c81e7a3933e079e189366d1c"],
]) {
  if (sha256(path.join(root, "vendor/oripa/SIGNUP-SMS-GATE-20261012", file)) !== digest) throw new Error(`Retained alpha.44 digest mismatch: ${file}`);
}
const alpha45Vendor = path.join(root, "vendor/oripa/PREREG-V14-20261016");
for (const [file, digest] of [
  ["SHA256SUMS", "e7a0175b9bdddce02ee2fdc052e6474cdfaa042ba461926762194f13af8905f7"],
  ["artifact-manifest.json", "0fd03ceb42cf316fc01de0c9757ee20be3bc1242b25cd52bc20870c50c2ce3a5"],
  ["oripa-storefront-client-2.0.0-alpha.45.tgz", "4a78f26395807fd0eff231249c9f2547d416de4a439309605fee9cd903433c4e"],
  ["oripa-storefront-testkit-2.0.0-alpha.45.tgz", "8e6577375c864a0681aa475ee39c6c7a0958bc09c754a92cd1252f543b9b2a7a"],
  ["public.openapi.json", "9fc089b11f70bc0f3e70d44e41c1ec4b32c7479b6ec24410d0481d45f5b6401f"],
]) {
  if (sha256(path.join(alpha45Vendor, file)) !== digest) throw new Error(`Retained alpha.45 digest mismatch: ${file}`);
}
const alpha46Expected = new Map([
  [
    "SHA256SUMS",
    "0377250f61bb15420fb58e0ab4b572289ded5a69407e48d43195fb4128c23372"
  ],
  [
    "oripa-storefront-client-2.0.0-alpha.46.tgz",
    "08bbfe84dd8e57fb69ba4578cbd1d63e711a0a579996821ecbec6bd5a6133a3f"
  ],
  [
    "artifact-manifest.json",
    "a55f578a94af700e68f0cd0d8eed0e18fb3867ec3be5e0ac0c8639a173cf2b26"
  ],
  [
    "oripa-storefront-testkit-2.0.0-alpha.46.tgz",
    "f4e324b859d1d96d66e78c9c1adf16616f132e4b114b10a2af4e9e5fe5a5de83"
  ],
  [
    "public.openapi.json",
    "81ee96478ee3d80539817b54321f9f6d181c2a78a3dae2062527dd81049dcec4"
  ]
]);
const alpha46Vendor = path.join(root, "vendor/oripa/SHIPPINGMIN-20261023");
for (const [file, digest] of alpha46Expected) {
  if (sha256(path.join(alpha46Vendor, file)) !== digest) throw new Error(`Retained alpha.46 digest mismatch: ${file}`);
}
const retainedInventory = readdirSync(retainedVendor).sort();
const expectedRetainedInventory = [...retainedExpected.keys(), "PROVENANCE.md"].sort();
if (JSON.stringify(retainedInventory) !== JSON.stringify(expectedRetainedInventory)) {
  throw new Error("Retained alpha.41 inventory mismatch");
}
const inventory = readdirSync(vendor).sort();
const expectedInventory = [...expected.keys(), "PROVENANCE.md"].sort();
if (JSON.stringify(inventory) !== JSON.stringify(expectedInventory)) {
  throw new Error("Artifact inventory mismatch");
}

const sums = new Map(
  readFileSync(path.join(vendor, "SHA256SUMS"), "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const match = line.match(/^([0-9a-f]{64})  (.+)$/);
      if (!match) throw new Error("SHA256SUMS format is invalid");
      return [match[2], match[1]];
    }),
);
for (const file of [
  "oripa-storefront-client-2.0.0-alpha.64.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.64.tgz",
  "public.openapi.json",
]) {
  if (sums.get(file) !== expected.get(file)) throw new Error(`SHA256SUMS mismatch: ${file}`);
}
if (sums.size !== 3) throw new Error("SHA256SUMS entry set is invalid");

const manifest = JSON.parse(readFileSync(path.join(vendor, "artifact-manifest.json"), "utf8"));
if (manifest.task_id !== "GAMECAT-20261219" || manifest.source_commit !== sourceCommit) {
  throw new Error("Artifact provenance mismatch");
}
if (manifest.bundle?.version !== bundleVersion || manifest.bundle?.predecessor !== predecessorBundleVersion ||
    manifest.bundle?.release_mode !== "contract-additive" || manifest.bundle?.immutable !== true) {
  throw new Error("Contract bundle declaration mismatch");
}
if (manifest.public_openapi?.file !== "public.openapi.json" ||
    manifest.public_openapi?.version !== publicApiVersion ||
    manifest.public_openapi?.sha256 !== expected.get("public.openapi.json") ||
    manifest.public_openapi?.operation_count !== 111 ||
    manifest.public_openapi?.breaking_change !== false) {
  throw new Error("Referenced Public OpenAPI manifest entry mismatch");
}
const manifestPackages = new Map((manifest.packages ?? []).map((entry) => [entry.name, entry]));
for (const [name, expectedPackage] of publishedPackages) {
  const entry = manifestPackages.get(name);
  if (entry?.disposition !== "published" || entry.browser_compatible !== true || entry.file !== expectedPackage.file ||
      entry.version !== expectedPackage.version || entry.sha256 !== expected.get(expectedPackage.file) ||
      name === "@oripa/storefront-client" && !entry.required_capabilities?.includes("identity.sms-phone-ownership.v2")) {
    throw new Error(`Published package manifest entry mismatch: ${name}`);
  }
}
const schemaEntry = manifestPackages.get(referencedSiteSchema.name);
if (schemaEntry?.disposition !== "referenced" || schemaEntry.file !== undefined ||
    schemaEntry.version !== referencedSiteSchema.version ||
    schemaEntry.source_bundle_version !== siteSchemaVersion ||
    schemaEntry.sha256 !== referencedSiteSchema.sha256) {
  throw new Error("Referenced Site Schema manifest entry mismatch");
}
if (manifestPackages.size !== 3 || manifest.packages?.length !== 3) throw new Error("Package manifest is incomplete");

const provenance = readFileSync(path.join(vendor, "PROVENANCE.md"), "utf8");
for (const value of [bundleVersion, publicApiVersion, siteSchemaVersion, sourceCommit, "GAMECAT-20261219", "50605478260", "17357264450", "4d9e96cef8744d557e3fa15088d098bc96856cb59a994358eb70039409ca5ed0", ...expected.values(), referencedSiteSchema.sha256]) {
  if (!provenance.includes(value)) throw new Error(`Artifact provenance is incomplete: ${value}`);
}
if (/\/(?:var\/(?:www|lib)|home)\//.test(provenance)) {
  throw new Error("Artifact provenance contains a server-specific path");
}

const sensitivePath = /(?:^|\/)(?:node_modules|\.env[^/]*|[^/]+\.(?:pem|key|p12|pfx))$/i;
for (const [packageName, { file, version }] of publishedPackages) {
  const archivePath = path.join(vendor, file);
  const entries = execFileSync("tar", ["-tzf", archivePath], { encoding: "utf8" }).trim().split("\n");
  const verboseEntries = execFileSync("tar", ["-tvzf", archivePath], { encoding: "utf8" }).split("\n");
  if (verboseEntries.some((entry) => /^[lh]/.test(entry))) throw new Error(`Archive links are not allowed: ${file}`);
  for (const entry of entries) {
    const parts = entry.split("/");
    if (!entry.startsWith("package/") || entry.startsWith("/") || parts.includes("..") || sensitivePath.test(entry)) {
      throw new Error(`Unsafe archive path: ${file}`);
    }
    const text = execFileSync("tar", ["-xOf", archivePath, entry]).toString("utf8");
    if (/\/(?:var\/(?:www|lib)|home)\//.test(text) ||
        /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text) ||
        /(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16})/.test(text)) {
      throw new Error(`Unsafe archive content: ${file}`);
    }
  }
  const packageJson = archiveJson(archivePath);
  if (packageJson.name !== packageName || packageJson.version !== version) {
    throw new Error(`Package identity mismatch: ${file}`);
  }
  for (const lifecycle of ["preinstall", "install", "postinstall", "prepare"]) {
    if (packageJson.scripts?.[lifecycle]) throw new Error(`Lifecycle script is not allowed: ${file}`);
  }
}

const clientArchive = path.join(vendor, publishedPackages.get("@oripa/storefront-client").file);
const clientPackage = archiveJson(clientArchive);
if (clientPackage.oripaCompatibility?.minimumPublicApiContract !== publicApiVersion) {
  throw new Error("Storefront Client Public API compatibility mismatch");
}
const constants = archiveText(clientArchive, "package/dist/constants.js");
if (!constants.includes(`STOREFRONT_CLIENT_VERSION = "${bundleVersion}"`)) {
  throw new Error("Storefront Client runtime version mismatch");
}
const clientReadbackDirectory = mkdtempSync(path.join(tmpdir(), "site-alpha37-client-"));
try {
  execFileSync("tar", ["-xzf", clientArchive, "-C", clientReadbackDirectory]);
  const extractedPackage = path.join(clientReadbackDirectory, "package");
  const browserModule = await import(pathToFileURL(path.join(extractedPackage, "dist/browser.js")).href);
  const constantsModule = await import(pathToFileURL(path.join(extractedPackage, "dist/constants.js")).href);
  let actualHeaderVersion = null;
  const transport = browserModule.createBrowserStorefrontClient({
    base_url: "/api/v2",
    default_timeout_ms: 500,
    fetch: async (_url, init) => {
      actualHeaderVersion = init.headers.get("X-Oripa-Client-Version");
      return new Response(JSON.stringify({ data: "ok" }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    },
    site_version: "1.0.0",
  });
  await transport.request({ path: "/artifact-version-readback", retry: false });
  if (constantsModule.STOREFRONT_CLIENT_VERSION !== bundleVersion || actualHeaderVersion !== bundleVersion) {
    throw new Error("Storefront Client runtime/header version mismatch");
  }
} finally {
  rmSync(clientReadbackDirectory, { force: true, recursive: true });
}
for (const operation of ["preRegister", "getPreRegistrationCampaign", "getPreRegistrationBonus"]) {
  if (!archiveText(clientArchive, "package/dist/identity.d.ts").includes(operation)) {
    throw new Error(`Pre-registration Client operation missing: ${operation}`);
  }
}
const generatedTypes = archiveText(clientArchive, "package/dist/generated/public.d.ts");
for (const declaration of [
  'first_user_offer: components["schemas"]["FirstUserOffer"];',
  'state: "active" | "expired" | "unauthenticated" | "unavailable";',
  'expires_at: string | null;',
  'as_of: string;',
]) {
  if (!generatedTypes.includes(declaration)) throw new Error(`First-user Client contract missing: ${declaration}`);
}
for (const declaration of [
  'PointProductLimitedBonusState: "active" | "upcoming" | "inactive";',
  'label: "期間限定ボーナスコイン";',
  "amount_text: string | null;",
  'limited_bonus?: components["schemas"]["PointProductLimitedBonus"];',
  'PaymentCardUiBootstrap: {',
  'PaymentCardComponentAction: {',
  'verification_status: "verified" | "unverified";',
  "registration_remaining?: number;",
  "next_capacity_at?: string | null;",
  'PaymentCardRegistrationStatus: "pending" | "requires_action" | "completed" | "failed" | "canceled" | "expired";',
  'type: "three_d_secure";',
  'saved_card_id: null | components["schemas"]["OpaqueId"];',
]) {
  if (!generatedTypes.includes(declaration)) throw new Error(`Retained Client type is missing: ${declaration}`);
}
for (const declaration of [
  "return_url: string;",
  "failure_url: string;",
  'provider: "fincode";',
  "is_live_mode: boolean;",
  "limited_bonus_points: number;",
  "total_points: number;",
  "PasswordResetConfirmRequest: {",
  "EmailChangeCompleted: {",
  "UserPasswordChangeRequest: {",
  "UserPasswordReauthenticationRequest: {",
  "SmsVerificationSendRequest: {",
  "SmsVerificationConfirmRequest: {",
  "SmsVerificationChallenge: {",
  "SmsVerificationAccepted: {",
  "SmsVerificationStatus: {",
  'status: "pending" | "accepted" | "failed" | "expired";',
  'delivery_state?: "pending" | "accepted" | "failed";',
  "verified_at?: string | null;",
  'next_action: "login";',
  "initiating_session_preserved: boolean;",
  "session_rotated: boolean;",
  "GachaRankPresentation: {",
  "rank_id: components[\"schemas\"][\"OpaqueId\"];",
  "rank_name: string;",
  "lineup_image: components[\"schemas\"][\"PresentationAsset\"];",
  "show_total_stock: boolean;",
  "total_stock: number | null;",
  "display_order: number;",
  "current_video: components[\"schemas\"][\"PresentationAsset\"];",
  "DrawResult: {",
  "rank_name_snapshot: string | null;",
  "result_image_snapshot: components[\"schemas\"][\"NullablePresentationAsset\"];",
  "video_snapshot: components[\"schemas\"][\"NullablePresentationAsset\"];",
]) {
  if (!generatedTypes.includes(declaration)) throw new Error(`Retained Client type is missing: ${declaration}`);
}
for (const legacyDeclaration of ["RankDisplay: {", "presentation_assets:"]) {
  if (generatedTypes.includes(legacyDeclaration)) {
    throw new Error(`Legacy Rank Client type remains: ${legacyDeclaration}`);
  }
}
if (/limited_bonus\??:\s*[^;]*\|\s*null/.test(generatedTypes)) {
  throw new Error("Limited Bonus Client type must remain optional and non-nullable");
}
const pointProductClient = archiveText(clientArchive, "package/dist/point-products.d.ts");
if (!pointProductClient.includes("createStorefrontPointProductClient") ||
    !pointProductClient.includes("listPointProducts")) {
  throw new Error("Retained Point Product Client contract is incomplete");
}
const paymentClient = archiveText(clientArchive, "package/dist/payments.d.ts");
if (!paymentClient.includes("getPaymentCardUiBootstrap()") ||
    !paymentClient.includes("startPayment(") ||
    !paymentClient.includes("resumeUnpaidPayment(") ||
    !paymentClient.includes("listCards()") ||
    !paymentClient.includes("startCardRegistration(") ||
    !paymentClient.includes("getCardRegistration(") ||
    !paymentClient.includes("reconcileCardRegistration(") ||
    !paymentClient.includes("cancelCardRegistration(")) {
  throw new Error("Canonical Payment Client contract is incomplete");
}
const paymentRuntime = archiveText(clientArchive, "package/dist/payments.js");
const resumeImplementations = paymentRuntime.split("resumeUnpaidPayment:").slice(1);
if (resumeImplementations.length !== 2 || resumeImplementations.some((implementation) => {
  const request = implementation.slice(0, implementation.indexOf("}),") + 3);
  return !request.includes('method: "POST"') || !request.includes("body: {}") ||
    !request.includes('csrf: "required"') || !request.includes("retry: false");
})) {
  throw new Error("Canonical Payment resume JSON request contract is incomplete");
}
const registrationStartImplementations = paymentRuntime.split("startCardRegistration:").slice(1);
if (registrationStartImplementations.length !== 2 || registrationStartImplementations.some((implementation) => {
  const request = implementation.slice(0, implementation.indexOf("}),") + 3);
  return !request.includes('path: "/me/payment-card-registrations"') ||
    !request.includes('method: "POST"') || !request.includes("body: input") ||
    !request.includes("idempotency_key: options.idempotency_key") ||
    !request.includes('csrf: "required"');
})) {
  throw new Error("Canonical Card Registration start request contract is incomplete");
}
for (const operation of ["reconcileCardRegistration:", "cancelCardRegistration:"]) {
  const implementations = paymentRuntime.split(operation).slice(1);
  if (implementations.length !== 2 || implementations.some((implementation) => {
    const request = implementation.slice(0, implementation.indexOf("}),") + 3);
    return !request.includes("/me/payment-card-registrations/") ||
      !request.includes('method: "POST"') || !request.includes("body: {}") ||
      !request.includes('csrf: "required"') || !request.includes("retry: false");
  })) {
    throw new Error(`Canonical Card Registration mutation contract is incomplete: ${operation}`);
  }
}
const registrationReads = paymentRuntime.split("getCardRegistration:").slice(1);
if (registrationReads.length !== 2 || registrationReads.some((implementation) =>
  !implementation.slice(0, implementation.indexOf("}),") + 3)
    .includes("/me/payment-card-registrations/"))) {
  throw new Error("Canonical Card Registration read contract is incomplete");
}
const browserDeclarations = archiveText(clientArchive, "package/dist/browser.d.ts");
const contactDeclarations = archiveText(clientArchive, "package/dist/content-contact.d.ts");
const contactRuntime = archiveText(clientArchive, "package/dist/content-contact.js");
if (!browserDeclarations.includes("createBrowserStorefrontContentContactClient") ||
    !contactDeclarations.includes("BrowserStorefrontContentContactClient") ||
    !contactDeclarations.includes("options: BrowserContactSubmissionOptions") ||
    !contactDeclarations.includes("idempotency_key: string;") ||
    !contactRuntime.includes("idempotency_key: options.idempotency_key") ||
    !contactRuntime.includes('path: "/contact-inquiries"') ||
    !contactRuntime.includes('csrf: "required"') ||
    !contactRuntime.includes("retry: false")) {
  throw new Error("Browser-safe Contact Client contract is incomplete");
}
const identityDeclarations = archiveText(clientArchive, "package/dist/identity.d.ts");
const identityRuntime = archiveText(clientArchive, "package/dist/identity.js");
for (const operation of [
  "requestPasswordReset",
  "confirmPasswordReset",
  "createEmailChangeRequest",
  "completeEmailChange",
  "changeUserPassword",
  "reauthenticateUserPassword",
  "validateAdvertisingCode",
  "getSmsVerificationStatus",
  "sendSmsVerification",
  "resendSmsVerification",
  "verifySmsCode",
]) {
  if (!identityDeclarations.includes(operation) || !identityRuntime.includes(operation)) {
    throw new Error(`Canonical Account Security Client operation is missing: ${operation}`);
  }
}
for (const route of [
  '"/auth/password/forgot"',
  '"/auth/password/reset"',
  '"/me/email-change-requests"',
  '"/me/password"',
  '"/me/password/reauthenticate"',
  '"/me/sms-verification"',
  '"/me/sms-verification/resend"',
  '"/me/sms-verification/verify"',
]) {
  if (!identityRuntime.includes(route)) throw new Error(`Canonical Account Security route is missing: ${route}`);
}
if (!identityRuntime.includes("/me/email-change-requests/${encodeURIComponent(request_id)}/complete") ||
    !identityRuntime.includes('method: "PUT"') ||
    !identityRuntime.includes('csrf: "required"')) {
  throw new Error("Canonical Account Security mutation contract is incomplete");
}

const testkitArchive = path.join(vendor, publishedPackages.get("@oripa/storefront-testkit").file);
const testkitPackage = archiveJson(testkitArchive);
if (testkitPackage.dependencies?.["@oripa/storefront-client"] !== bundleVersion ||
    testkitPackage.dependencies?.["@oripa/site-schema"] !== siteSchemaVersion ||
    testkitPackage.oripaCompatibility?.storefrontClientVersion !== bundleVersion ||
    testkitPackage.oripaCompatibility?.siteSchemaVersion !== siteSchemaVersion ||
    testkitPackage.oripaCompatibility?.publicApiOperationCount !== 111) {
  throw new Error("Testkit mixed-version dependency declaration mismatch");
}
const testkitFixtures = archiveText(testkitArchive, "package/dist/fixtures.d.ts");
if (!testkitFixtures.includes("PUBLIC_ADVERTISING_ATTRIBUTION_FIXTURES")) {
  throw new Error("Advertising attribution fixtures missing");
}
for (const fixture of [
  "PUBLIC_CONTACT_FIXTURE",
  "PUBLIC_CONTACT_PROBLEM_FIXTURES",
  'readonly website: "";',
  'readonly status: "accepted";',
  'readonly status: 422;',
  'readonly status: 429;',
]) {
  if (!testkitFixtures.includes(fixture)) throw new Error(`Canonical Contact Testkit fixture is missing: ${fixture}`);
}
for (const retainedFixture of [
  "PUBLIC_POINT_PRODUCT_FIXTURES",
  'readonly state: "active";',
  'readonly state: "upcoming";',
  'readonly state: "inactive";',
  'readonly label: "期間限定ボーナスコイン";',
  "readonly amount_text: null;",
]) {
  if (!testkitFixtures.includes(retainedFixture)) {
    throw new Error(`Retained Testkit fixture is missing: ${retainedFixture}`);
  }
}
if (testkitFixtures.includes("readonly limited_bonus: null")) {
  throw new Error("Testkit must not publish a non-canonical null Limited Bonus fixture");
}
for (const paymentFixture of [
  "PUBLIC_PAYMENT_CARD_UI_BOOTSTRAP_FIXTURES",
  "PUBLIC_PAYMENT_CARD_REGISTRATION_FIXTURES",
  "PUBLIC_PAYMENT_CARD_CAPACITY_FIXTURES",
  "PUBLIC_PAYMENT_CARD_REGISTRATION_PROBLEM_FIXTURES",
  'readonly provider: "fincode";',
  "readonly is_live_mode: false;",
  'readonly status: "requires_action";',
  'readonly status: "completed";',
  'readonly saved_card_id: "0198a001-0000-7000-8000-000000009802";',
  "readonly registration_remaining: 0;",
  'readonly next_capacity_at: "2026-08-29T12:15:00Z";',
  "PUBLIC_PAYMENT_GRANT_FIXTURES",
  "readonly limited_bonus_points: 2000;",
  "readonly total_points: 13000;",
]) {
  if (!testkitFixtures.includes(paymentFixture)) {
    throw new Error(`Canonical Payment Testkit fixture is missing: ${paymentFixture}`);
  }
}
for (const accountSecurityFixture of [
  "PUBLIC_ACCOUNT_SECURITY_FIXTURE",
  "PUBLIC_ACCOUNT_SECURITY_PROBLEM_FIXTURES",
  "readonly authenticated: false;",
  "readonly initiating_session_preserved: true;",
  "readonly session_rotated: true;",
  'readonly code: "INVALID_PASSWORD_RESET";',
  'readonly code: "PASSWORD_POLICY_VIOLATION";',
  'readonly code: "EMAIL_UNCHANGED";',
  'readonly code: "EMAIL_ALREADY_CLAIMED";',
  'readonly code: "INVALID_EMAIL_CHANGE_REQUEST";',
  'readonly code: "PASSWORD_UNCHANGED";',
  'readonly code: "INVALID_REAUTHENTICATION";',
]) {
  if (!testkitFixtures.includes(accountSecurityFixture)) {
    throw new Error(`Canonical Account Security Testkit fixture is missing: ${accountSecurityFixture}`);
  }
}
for (const smsFixture of [
  "PUBLIC_SMS_VERIFICATION_FIXTURES",
  'readonly delivery_state: "pending";',
  'readonly delivery_state: "accepted";',
  'readonly delivery_state: "failed";',
  'readonly phone: "+819012345678";',
  'readonly code: "PHONE_NUMBER_UNAVAILABLE";',
  'readonly code: "INVALID_SMS_VERIFICATION";',
  'readonly code: "SMS_VERIFICATION_REQUIRED";',
  "readonly retry_after_seconds: 59;",
]) {
  if (!testkitFixtures.includes(smsFixture)) {
    throw new Error(`Canonical SMS Verification Testkit fixture is missing: ${smsFixture}`);
  }
}
for (const rankFixture of [
  "PUBLIC_CATALOG_FIXTURE",
  'readonly rank_name: "Sランク";',
  'readonly alt_text: "Sランク景品ラインナップ";',
  "readonly show_total_stock: true;",
  "readonly total_stock: 10;",
  "readonly display_order: 10;",
  'readonly media_type: "video";',
  'readonly alt_text: "Sランク抽選演出";',
]) {
  if (!testkitFixtures.includes(rankFixture)) {
    throw new Error(`Canonical Rank Testkit fixture is missing: ${rankFixture}`);
  }
}
const catalogFixtureDeclaration = testkitFixtures.slice(
  testkitFixtures.indexOf("readonly ranks:"),
  testkitFixtures.indexOf("readonly prizes:", testkitFixtures.indexOf("readonly ranks:")),
);
for (const legacyFixtureField of ["readonly code:", "readonly prizes:", "readonly presentation_assets:"]) {
  if (catalogFixtureDeclaration.includes(legacyFixtureField)) {
    throw new Error(`Legacy Rank Testkit fixture remains: ${legacyFixtureField}`);
  }
}

const schemaArchive = path.join(schemaVendor, referencedSiteSchema.file);
if (sha256(schemaArchive) !== referencedSiteSchema.sha256) throw new Error("Referenced Site Schema digest mismatch");
const schemaPackage = archiveJson(schemaArchive);
if (schemaPackage.name !== referencedSiteSchema.name || schemaPackage.version !== siteSchemaVersion) {
  throw new Error("Referenced Site Schema identity mismatch");
}
const currentOpenApi = readFileSync(path.join(vendor, "public.openapi.json"));
const retainedOpenApi = readFileSync(path.join(retainedVendor, "public.openapi.json"));
const openApi = JSON.parse(currentOpenApi.toString("utf8"));
const predecessorOpenApi = JSON.parse(retainedOpenApi.toString("utf8"));
const alpha47OpenApi = JSON.parse(readFileSync(path.join(root, "vendor/oripa/PAY234-ALPHA47-20261028/public.openapi.json"), "utf8"));
const alpha46OpenApi = JSON.parse(readFileSync(path.join(alpha46Vendor, "public.openapi.json"), "utf8"));
const alpha45OpenApi = JSON.parse(readFileSync(path.join(alpha45Vendor, "public.openapi.json"), "utf8"));
const firstUserOffer = openApi.components?.schemas?.FirstUserOffer;
const pointCollection = openApi.components?.schemas?.PointProductCollection;
if (JSON.stringify(firstUserOffer?.required) !== JSON.stringify(["state", "expires_at", "as_of"]) ||
    JSON.stringify(firstUserOffer?.properties?.state?.enum) !== JSON.stringify(["active", "expired", "unauthenticated", "unavailable"]) ||
    JSON.stringify(firstUserOffer?.properties?.expires_at?.type) !== JSON.stringify(["string", "null"]) ||
    firstUserOffer?.properties?.expires_at?.format !== "date-time" ||
    firstUserOffer?.properties?.as_of?.format !== "date-time" ||
    !pointCollection?.required?.includes("first_user_offer") ||
    pointCollection?.properties?.first_user_offer?.$ref !== "#/components/schemas/FirstUserOffer" ||
    JSON.stringify(pointCollection?.["x-oripa-response-required-additions"]) !== JSON.stringify(["first_user_offer"])) {
  throw new Error("Canonical first-user offer response contract mismatch");
}
const operationIds = (document) => new Set(Object.values(document.paths ?? {}).flatMap((pathItem) =>
  Object.values(pathItem).flatMap((operation) => operation?.operationId ? [operation.operationId] : [])));
const smsRequiredOperations = new Set([
  "createDraw", "getDrawRequest", "listUserPrizes", "getWallet", "listPointLedgerEntries", "listDrawHistory",
  "getLineFriendState", "getUserPrize", "exchangeUserPrizes", "listShippingAddresses", "createShippingAddress",
  "getShippingAddress", "updateShippingAddress", "deleteShippingAddress", "listShippingRequests", "createShippingRequest",
  "getShippingRequest", "createPayment", "resumeUnpaidPayment", "listMyPayments", "listPaymentCards",
  "getPaymentCardUiBootstrap", "createPaymentCardRegistrationIntent", "startPaymentCardRegistration",
]);
const smsDefaultResponseOperations = new Set(["resumeUnpaidPayment", "listMyPayments", "startPaymentCardRegistration"]);
for (const [path, contract] of Object.entries(predecessorOpenApi.paths)) {
  const expectedContract = structuredClone(contract);
  for (const operation of Object.values(expectedContract)) {
    if (!smsRequiredOperations.has(operation.operationId)) continue;
    operation["x-sms-verification"] = "required";
    if (!smsDefaultResponseOperations.has(operation.operationId)) operation.responses["403"] = {
      description: "SMS_VERIFICATION_REQUIRED。現在の電話番号のSMS認証が必要。",
      content: { "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
    };
  }
  if (!isDeepStrictEqual(expectedContract, alpha45OpenApi.paths[path])) throw new Error(`Standard operation changed outside approved SMS gate: ${path}`);
}
for (const [route, contract] of Object.entries(alpha45OpenApi.paths)) {
  const expectedContract = structuredClone(contract);
  if (route === "/gachas") expectedContract.get.parameters.unshift({
    name: "member_rank_eligible_only", in: "query", required: false,
    description: "会員ランク条件があり、現在の会員が引ける通常ガチャだけ。未ログイン・機能OFFは空。",
    schema: { type: "boolean", default: false },
  });
  if (route === "/me/shipping-requests") expectedContract.post.responses["409"] = {
    description: "下限未達（合計0ptを含む）、状態競合または冪等性競合。最新Policyを再取得する。",
    content: { "application/problem+json": { schema: { anyOf: [
      { $ref: "#/components/schemas/ShippingMinimumPointsProblem" },
      { $ref: "#/components/schemas/FulfillmentProblemDetails" },
    ] } } },
  };
  if (!isDeepStrictEqual(expectedContract, alpha46OpenApi.paths[route])) {
    throw new Error(`Operation changed outside published alpha.46 additive contract: ${route}`);
  }
}
for (const [route, contract] of Object.entries(alpha46OpenApi.paths)) {
  const expectedContract = structuredClone(contract);
  if (route === "/payments") {
    expectedContract.post.summary = "設定済みProviderのPaymentを支払操作時に開始する";
    expectedContract.post.description = "paidyはデジタル商品用Checkoutを返し、paidy-authorizationsのサーバー照合とCaptureで確定する。 " + contract.post.description;
  }
  if (!isDeepStrictEqual(expectedContract, alpha47OpenApi.paths[route])) {
    throw new Error(`Operation changed outside published alpha.47 additive contract: ${route}`);
  }
}
const alpha48OpenApi = JSON.parse(readFileSync(path.join(root, "vendor/oripa/CLOSURE-ALPHA48-20261028/public.openapi.json"), "utf8"));
{
const openApi = JSON.parse(readFileSync(path.join(root, "vendor/oripa/MEMBERRANK-ALPHA49-20261104/public.openapi.json"), "utf8"));
if (!isDeepStrictEqual(alpha48OpenApi.paths, openApi.paths)) throw new Error("alpha.50 changed existing operations");
const rankChanges = new Set(["MemberRankPublicSetting", "MyMemberRankDisabled", "MyMemberRankEnabled"]);
if (!isDeepStrictEqual(Object.keys(alpha48OpenApi.components.schemas).sort(), Object.keys(openApi.components.schemas).sort())) throw new Error("alpha.50 schema inventory changed");
for (const [name, schema] of Object.entries(alpha48OpenApi.components.schemas)) {
  if (!rankChanges.has(name) && !isDeepStrictEqual(schema, openApi.components.schemas[name])) throw new Error(`Unrelated alpha.50 schema change: ${name}`);
}
const cumulative = openApi.components.schemas.MyMemberRankEnabled.properties;
if (cumulative.point_basis.const !== "cumulative" || cumulative.period.type !== "null" ||
    cumulative.maintain.type !== "null" || cumulative.demotion_protection.type !== "null" ||
    cumulative.breakdown.properties.recent.maxItems !== 3 ||
    cumulative.breakdown.properties.recent.items.properties.kind.const !== "purchase" ||
    !isDeepStrictEqual(cumulative.breakdown.required, ["recent", "total"]) ||
    cumulative.promotion_bonus.properties.received.type !== "boolean" || cumulative.transferred.type !== "boolean" ||
    openApi.components.schemas.MemberRankPublicSetting.properties.maintain_line.type !== "null") {
  throw new Error("alpha.50 cumulative member rank contract mismatch");
}
}
for (const [route, contract] of Object.entries(alpha47OpenApi.paths)) {
  if (!isDeepStrictEqual(contract, alpha48OpenApi.paths[route])) throw new Error(`Retained alpha.47 operation changed: ${route}`);
}
for (const operation of ["getAccountClosurePreview", "sendAccountClosureEmailCode", "closeAccount"]) {
  if (!archiveText(clientArchive, "package/dist/identity.d.ts").includes(operation)) throw new Error(`Closure Client operation missing: ${operation}`);
}
for (const [route, method, id] of [["/me/account-closure", "get", "getAccountClosurePreview"], ["/me/account-closure", "post", "closeAccount"], ["/me/account-closure/email-code", "post", "sendAccountClosureEmailCode"]]) {
  const operation = openApi.paths?.[route]?.[method];
  if (operation?.operationId !== id || !isDeepStrictEqual(operation.security, [{ userSession: [] }])) throw new Error(`Closure contract mismatch: ${id}`);
  if (method === "post" && !identityRuntime.includes('csrf: "required"')) throw new Error("Closure CSRF boundary missing");
}
const shippingPolicyOperation = openApi.paths?.["/me/shipping-policy"]?.get;
if (shippingPolicyOperation?.operationId !== "getShippingPolicy" ||
    shippingPolicyOperation?.["x-sms-verification"] !== "required" ||
    shippingPolicyOperation?.["x-cache-policy"] !== "no-store" ||
    !isDeepStrictEqual(shippingPolicyOperation?.security, [{ userSession: [] }]) ||
    !generatedTypes.includes('ShippingPolicy: {') || !generatedTypes.includes('ShippingMinimumPointsProblem: components["schemas"]["ProblemDetails"] & {') ||
    !archiveText(clientArchive, "package/dist/prize-shipping.d.ts").includes('getShippingPolicy(signal?: AbortSignal)') ||
    !archiveText(clientArchive, "package/dist/errors.d.ts").includes('isShippingMinimumPointsProblemError') ||
    !testkitFixtures.includes('SHIPPING_POLICY_FIXTURES') || !testkitFixtures.includes('SHIPPING_MINIMUM_PROBLEM_FIXTURE')) {
  throw new Error("Canonical shipping minimum contract mismatch");
}
const registrationInput = openApi.components?.schemas?.UserRegistrationRequest;
if (!isDeepStrictEqual(registrationInput?.required, ["full_name", "birth_date", "email", "password"]) ||
    registrationInput?.properties?.birth_date?.format !== "date" ||
    registrationInput?.properties?.full_name?.maxLength !== 255 ||
    !generatedTypes.includes("full_name: string;") || !generatedTypes.includes("birth_date: string;") ||
    openApi.components?.schemas?.ExternalIdentityStartRequest?.required?.includes("birth_date")) {
  throw new Error("Canonical signup input contract mismatch");
}
const currentOperations = operationIds(openApi);
const predecessorOperations = operationIds(predecessorOpenApi);
const gameOperations = [
  "listGameGachas", "getGameGacha", "getGameLineup", "listGameDraws", "gameSession",
  "gameBalance", "gameSpin", "gameRoundStatus", "gameRoundEnd", "gameCardAction",
];
const expectedAddedOperations = [...gameOperations, "cancelPayment", "cancelStripeCheckout", "resumeStripeCheckout", "syncStripePayment", "getPendingConversionEvents", "claimConversionEvent", "deliverConversionEvent", "abandonPaidyCheckout", "closeAccount", "getAccountClosurePreview", "sendAccountClosureEmailCode", "confirmPaidyAuthorization", "getLoginGacha", "getMyMemberRank", "getMyPreRegistrationBonus", "getPreRegistrationCampaign", "getShippingPolicy", "listLoginGachas", "listMemberRanks", "listPaymentMethods", "normalizeTechcoinPaymentFailureReturn", "normalizeTechcoinPaymentReturn", "preRegisterUser", "recordPaymentClientEvent", "reportUnivapayCharge"].sort();
const actualAddedOperations = [...currentOperations].filter((operation) => !predecessorOperations.has(operation)).sort();
if ([...predecessorOperations].some((operation) => !currentOperations.has(operation)) ||
    JSON.stringify(actualAddedOperations) !== JSON.stringify(expectedAddedOperations)) {
  throw new Error("Public OpenAPI operation set mismatch");
}
if (openApi.info?.version !== publicApiVersion || currentOperations.size !== 111 ||
    !openApi.paths?.["/catalog/presentation-assets/{asset_id}/content"]?.get ||
    !openApi.paths?.["/me/payment-card-ui-bootstrap"]?.get ||
    !openApi.paths?.["/payments"]?.post ||
    !openApi.paths?.["/payments/{payment_id}"]?.get ||
    !openApi.paths?.["/me/payment-card-registrations"]?.post ||
    !openApi.paths?.["/me/payment-card-registrations/{registration_id}"]?.get ||
    !openApi.paths?.["/me/payment-card-registrations/{registration_id}/reconcile"]?.post ||
    !openApi.paths?.["/me/payment-card-registrations/{registration_id}/cancel"]?.post ||
    !openApi.paths?.["/payment-card-registration-returns/fincode/normal"]?.post ||
    !openApi.paths?.["/payment-card-registration-returns/fincode/failure"]?.post ||
    !openApi.paths?.["/auth/password/forgot"]?.post ||
    !openApi.paths?.["/auth/password/reset"]?.post ||
    !openApi.paths?.["/me/email-change-requests"]?.post ||
    !openApi.paths?.["/me/email-change-requests/{email_change_request_id}/complete"]?.post ||
    !openApi.paths?.["/me/password"]?.put ||
    !openApi.paths?.["/me/password/reauthenticate"]?.post ||
    !openApi.paths?.["/me/sms-verification"]?.get ||
    !openApi.paths?.["/me/sms-verification"]?.post ||
    !openApi.paths?.["/me/sms-verification/resend"]?.post ||
    !openApi.paths?.["/me/sms-verification/verify"]?.post) {
  throw new Error("Canonical Public OpenAPI retained-operation contract mismatch");
}
const validation = openApi.paths?.["/advertising-code-validation"]?.get;
if (validation?.operationId !== "validateAdvertisingCode" ||
    !identityRuntime.includes('`/advertising-code-validation?')) {
  throw new Error("Advertising validation operation mismatch");
}
for (const name of ["UserRegistrationRequest", "ExternalIdentityStartRequest"]) {
  const schema = openApi.components?.schemas?.[name];
  if (schema?.properties?.advertising_code?.$ref !== "#/components/schemas/AdvertisingCodeCandidate" ||
      schema?.required?.includes("advertising_code")) {
    throw new Error(`Optional advertising candidate contract mismatch: ${name}`);
  }
}
const contactOperation = openApi.paths?.["/contact-inquiries"]?.post;
const contactInput = openApi.components?.schemas?.CreateContactInquiryRequest;
if (contactOperation?.["x-idempotency"] !== "required" ||
    JSON.stringify(contactOperation?.security) !== JSON.stringify([{ userSession: [] }]) ||
    !contactOperation?.parameters?.some((parameter) => parameter.$ref === "#/components/parameters/IdempotencyKey") ||
    contactInput?.properties?.inquiry_id?.$ref !== "#/components/schemas/OpaqueId" ||
    contactInput?.required?.includes("inquiry_id") ||
    contactOperation?.responses?.["202"]?.content?.["application/json"]?.schema?.$ref !== "#/components/schemas/ContactInquiryReceipt") {
  throw new Error("Canonical authenticated Contact follow-up contract mismatch");
}
const rankSchema = openApi.components?.schemas?.GachaRankPresentation;
const gachaDetailSchema = openApi.components?.schemas?.GachaDetail;
const rankReferenceSchema = openApi.components?.schemas?.RankReference;
const drawResultSchema = openApi.components?.schemas?.DrawResult;
if (rankSchema?.additionalProperties !== false ||
    JSON.stringify(rankSchema?.required) !== JSON.stringify([
      "rank_id", "rank_name", "lineup_image", "show_total_stock", "total_stock", "display_order", "current_video",
    ]) ||
    rankSchema?.properties?.total_stock?.type?.[1] !== "null" ||
    gachaDetailSchema?.properties?.ranks?.items?.$ref !== "#/components/schemas/GachaRankPresentation" ||
    rankReferenceSchema?.properties?.code !== undefined ||
    openApi.components?.schemas?.RankDisplay !== undefined ||
    drawResultSchema?.properties?.rank_name_snapshot === undefined ||
    drawResultSchema?.properties?.result_image_snapshot?.$ref !== "#/components/schemas/NullablePresentationAsset" ||
    drawResultSchema?.properties?.video_snapshot?.$ref !== "#/components/schemas/NullablePresentationAsset") {
  throw new Error("Canonical Rank and Draw snapshot schema mismatch");
}
const lineupPrizeSchema = openApi.components?.schemas?.GachaLineupPrize;
if (gachaDetailSchema?.properties?.prizes?.items?.$ref !== "#/components/schemas/GachaLineupPrize" ||
    JSON.stringify(lineupPrizeSchema?.required) !== JSON.stringify(["id", "name", "rank_id", "presentation_asset", "total_inventory", "display_order"]) ||
    lineupPrizeSchema?.properties?.total_inventory?.type !== "integer" ||
    lineupPrizeSchema?.properties?.total_inventory?.minimum !== 0 ||
    lineupPrizeSchema?.properties?.presentation_asset?.$ref !== "#/components/schemas/NullablePresentationAsset" ||
    drawResultSchema?.properties?.rank_lineup_image?.$ref !== "#/components/schemas/NullablePresentationAsset" ||
    openApi.components?.schemas?.DrawPrizeReference?.properties?.presentation_asset?.$ref !== "#/components/schemas/NullablePresentationAsset" ||
    !generatedTypes.includes('prizes?: components["schemas"]["GachaLineupPrize"][];') ||
    !generatedTypes.includes('rank_lineup_image?: components["schemas"]["NullablePresentationAsset"];')) {
  throw new Error("Canonical Prize image, quantity and Rank lineup contract mismatch");
}

for (const schemaName of ["GachaLineupPrize", "UserPrize"]) {
  const schema = openApi.components?.schemas?.[schemaName];
  if (schema?.properties?.shipping_only?.type !== "boolean") {
    throw new Error(`Shipping-only snapshot contract missing: ${schemaName}`);
  }
  const declaration = generatedTypes.split(`${schemaName}: {`)[1]?.split("\n        };")[0];
  if (!declaration?.includes("shipping_only?: boolean;")) {
    throw new Error(`Generated shipping-only field missing: ${schemaName}`);
  }
}
if (!openApi.components?.schemas?.UserPrizeActionUnavailableReason?.enum?.includes("shipping_only") ||
    !generatedTypes.includes('"exchange_points_unavailable" | "shipping_only"') ||
    !testkitFixtures.includes("PUBLIC_SHIPPING_ONLY_PRIZE_FIXTURE") ||
    !testkitFixtures.includes("readonly shipping_only: true;")) {
  throw new Error("Shipping-only action reason or Testkit fixture missing");
}

const drawResponseSchema = openApi.components?.schemas?.DrawResponse;
const drawPresentationSchema = openApi.components?.schemas?.DrawPresentation;
if (drawResponseSchema?.properties?.results?.maxItems !== 1000 ||
    drawResponseSchema?.properties?.high_rank_results?.maxItems !== 20 ||
    drawResponseSchema?.required?.includes("presentation") ||
    JSON.stringify(drawResponseSchema?.properties?.presentation?.oneOf) !== JSON.stringify([
      { $ref: "#/components/schemas/DrawPresentation" }, { type: "null" },
    ]) ||
    drawPresentationSchema?.properties?.rank?.$ref !== "#/components/schemas/RankReference" ||
    drawPresentationSchema?.properties?.video_snapshot?.$ref !== "#/components/schemas/PresentationAsset" ||
    !generatedTypes.includes('presentation?: components["schemas"]["DrawPresentation"] | null;') ||
    !generatedTypes.includes('results?: components["schemas"]["DrawResult"][];')) {
  throw new Error("Canonical Draw presentation/full-results contract mismatch");
}

const registrationSchema = openApi.components?.schemas?.PaymentCardRegistration;
const capacitySchema = openApi.components?.schemas?.PaymentCardCollection?.properties?.limits?.properties;
if (JSON.stringify(openApi.components?.schemas?.PaymentCardRegistrationStatus?.enum) !==
      JSON.stringify(["pending", "requires_action", "completed", "failed", "canceled", "expired"]) ||
    registrationSchema?.properties?.saved_card_id?.description?.includes("completed") !== true ||
    !capacitySchema?.registration_remaining || !capacitySchema?.next_capacity_at) {
  throw new Error("Canonical Card Registration schema mismatch");
}
const smsChallengeSchema = openApi.components?.schemas?.SmsVerificationChallenge;
const smsStatusSchema = openApi.components?.schemas?.SmsVerificationStatus;
if (JSON.stringify(smsChallengeSchema?.properties?.status?.enum) !==
      JSON.stringify(["pending", "accepted", "failed", "expired"]) ||
    JSON.stringify(smsChallengeSchema?.properties?.delivery_state?.enum) !==
      JSON.stringify(["pending", "accepted", "failed"]) ||
    !smsStatusSchema?.properties?.phone ||
    !smsStatusSchema?.properties?.verified_at ||
    !openApi.components?.schemas?.PublicAuthProblemCode?.enum?.includes("PHONE_NUMBER_UNAVAILABLE") ||
    !openApi.components?.schemas?.PublicAuthProblemCode?.enum?.includes("SMS_DELIVERY_UNAVAILABLE") ||
    !openApi.components?.schemas?.FulfillmentProblemCode?.enum?.includes("SMS_VERIFICATION_REQUIRED")) {
  throw new Error("Canonical SMS Verification contract mismatch");
}

const packageJsonText = readFileSync(path.join(root, "package.json"), "utf8");
const lockfileText = readFileSync(path.join(root, "pnpm-lock.yaml"), "utf8");
for (const content of [packageJsonText, lockfileText]) {
  if (/file:(?:\/var\/|\/home\/|[A-Za-z]:\\)/.test(content)) {
    throw new Error("Server-specific file dependency");
  }
  for (const required of [
    "vendor/oripa/GAMECAT-20261219/oripa-storefront-client-2.0.0-alpha.64.tgz",
    "vendor/oripa/GAMECAT-20261219/oripa-storefront-testkit-2.0.0-alpha.64.tgz",
    "vendor/oripa/MIG-063B/oripa-site-schema-2.0.0-alpha.23.tgz",
  ]) {
    if (!content.includes(required)) throw new Error(`Canonical package pin is missing: ${required}`);
  }
}
if (JSON.parse(packageJsonText).dependencies?.["@fincode/js"] !== "1.1.0" ||
    !lockfileText.includes("'@fincode/js@1.1.0':") ||
    !lockfileText.includes("sha512-0TjeUFmj1eTAyHzoCqTNrLsBkw+q14AhrWvkNrBgOG2HNTUd2VCFYHgeRyNPTPpScl8YaDm6IpYXlnlyb1CEnQ==")) {
  throw new Error("Canonical fincode SDK dependency is not exactly pinned");
}
for (const obsolete of [
  "oripa-storefront-client-2.0.0-alpha.63.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.63.tgz",
  "oripa-storefront-client-2.0.0-alpha.62.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.62.tgz",
  "oripa-storefront-client-2.0.0-alpha.61.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.61.tgz",
  "oripa-storefront-client-2.0.0-alpha.60.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.60.tgz",
  "oripa-storefront-client-2.0.0-alpha.59.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.59.tgz",
  "oripa-storefront-client-2.0.0-alpha.57.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.57.tgz",
  "oripa-storefront-client-2.0.0-alpha.56.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.56.tgz",
  "oripa-storefront-client-2.0.0-alpha.55.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.55.tgz",
  "oripa-storefront-client-2.0.0-alpha.54.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.54.tgz",
  "oripa-storefront-client-2.0.0-alpha.53.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.53.tgz",
  "oripa-storefront-client-2.0.0-alpha.52.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.52.tgz",
  "oripa-storefront-client-2.0.0-alpha.51.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.51.tgz",
  "oripa-storefront-client-2.0.0-alpha.50.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.50.tgz",
  "oripa-storefront-client-2.0.0-alpha.49.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.49.tgz",
  "oripa-storefront-client-2.0.0-alpha.48.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.48.tgz",
  "oripa-storefront-client-2.0.0-alpha.47.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.47.tgz",
  "oripa-storefront-client-2.0.0-alpha.46.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.46.tgz",
  "oripa-storefront-client-2.0.0-alpha.45.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.45.tgz",
  "oripa-storefront-client-2.0.0-alpha.44.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.44.tgz",
  "oripa-storefront-client-2.0.0-alpha.43.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.43.tgz",
  "oripa-storefront-client-2.0.0-alpha.42.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.42.tgz",
  "oripa-storefront-client-2.0.0-alpha.41.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.41.tgz",
  "oripa-storefront-client-2.0.0-alpha.36.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.36.tgz",
  "oripa-storefront-client-2.0.0-alpha.35.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.35.tgz",
  "vendor/oripa/MIG-099/oripa-storefront-client-2.0.0-alpha.34.tgz",
  "vendor/oripa/MIG-099/oripa-storefront-testkit-2.0.0-alpha.34.tgz",
  "oripa-storefront-client-2.0.0-alpha.34.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.34.tgz",
  "vendor/oripa/GOV-025/oripa-storefront-client-2.0.0-alpha.33.tgz",
  "vendor/oripa/GOV-025/oripa-storefront-testkit-2.0.0-alpha.33.tgz",
  "oripa-storefront-client-2.0.0-alpha.33.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.33.tgz",
  "vendor/oripa/GOV-023/oripa-storefront-client-2.0.0-alpha.32.tgz",
  "vendor/oripa/GOV-023/oripa-storefront-testkit-2.0.0-alpha.32.tgz",
  "oripa-storefront-client-2.0.0-alpha.32.tgz",
  "oripa-storefront-testkit-2.0.0-alpha.32.tgz",
  "vendor/oripa/MIG-098/oripa-storefront-client-2.0.0-alpha.31.tgz",
  "vendor/oripa/MIG-098/oripa-storefront-testkit-2.0.0-alpha.31.tgz",
  "vendor/oripa/MIG-096/oripa-storefront-client-2.0.0-alpha.30.tgz",
  "vendor/oripa/MIG-096/oripa-storefront-testkit-2.0.0-alpha.30.tgz",
  "vendor/oripa/MIG-094/oripa-storefront-client-2.0.0-alpha.29.tgz",
  "vendor/oripa/MIG-094/oripa-storefront-testkit-2.0.0-alpha.29.tgz",
  "vendor/oripa/MIG-089/oripa-storefront-client-2.0.0-alpha.28.tgz",
  "vendor/oripa/MIG-089/oripa-storefront-testkit-2.0.0-alpha.28.tgz",
  "vendor/oripa/STORE-SITE-034/oripa-storefront-client-2.0.0-alpha.24.tgz",
  "vendor/oripa/STORE-SITE-034/oripa-storefront-testkit-2.0.0-alpha.24.tgz",
  "vendor/oripa/MIG-063B/oripa-storefront-client-2.0.0-alpha.23.tgz",
  "vendor/oripa/MIG-063B/oripa-storefront-testkit-2.0.0-alpha.23.tgz",
]) {
if (packageJsonText.includes(obsolete) || lockfileText.includes(obsolete)) {
    throw new Error(`Obsolete Production package pin remains: ${obsolete}`);
  }
}



{
const openApi = JSON.parse(readFileSync(path.join(alpha50Vendor, "public.openapi.json"), "utf8"));
const alpha49 = JSON.parse(readFileSync(path.join(root, "vendor/oripa/MEMBERRANK-ALPHA49-20261104/public.openapi.json"), "utf8"));
const exchangeSchemas = new Set(["LoginGachaPrize", "UserPrizeActionUnavailableReason", "UserPrize", "GachaLineupPrize", "DrawPrizeReference"]);
if (!isDeepStrictEqual(Object.keys(alpha49.components.schemas).sort(), Object.keys(openApi.components.schemas).sort())) throw new Error("alpha.50 schema inventory changed");
for (const [name, schema] of Object.entries(alpha49.components.schemas)) {
  if (!exchangeSchemas.has(name) && !isDeepStrictEqual(schema, openApi.components.schemas[name])) throw new Error(`Unrelated alpha.50 schema change: ${name}`);
}
for (const [route, contract] of Object.entries(alpha49.paths)) {
  if (route !== "/me/prizes" && !isDeepStrictEqual(contract, openApi.paths[route])) throw new Error(`Unrelated alpha.50 path change: ${route}`);
}
for (const name of ["LoginGachaPrize", "UserPrize", "GachaLineupPrize", "DrawPrizeReference"]) {
  if (openApi.components.schemas[name].properties.exchange_only.type !== "boolean") throw new Error(`Missing exchange_only: ${name}`);
}

}

// Only the formally published five-field Paidy delta and document version differ.
const alpha50 = JSON.parse(readFileSync(path.join(alpha50Vendor, "public.openapi.json"), "utf8"));
const alpha51 = JSON.parse(readFileSync(path.join(alpha51Vendor, "public.openapi.json"), "utf8"));
const normalized = structuredClone(alpha51);
normalized.info.version = alpha50.info.version;
const buyerData = normalized.components.schemas.PaymentPaidyCheckoutAction.properties.payload.properties.buyer_data;
for (const field of ["account_registration_date", "delivery_locn_type", "days_since_first_transaction", "previous_payment_methods", "order_item_categories"]) {
  if (!(field in buyerData.properties)) throw new Error(`Missing published Paidy field: ${field}`);
  delete buyerData.properties[field];
}
for (const field of ["account_registration_date", "previous_payment_methods"]) {
  if (!buyerData.required.includes(field)) throw new Error(`Missing required Paidy field: ${field}`);
}
buyerData.required = buyerData.required.filter(field => !["account_registration_date", "previous_payment_methods"].includes(field));
if (!isDeepStrictEqual(normalized, alpha50)) throw new Error("Contract changed outside the published Paidy v2.3 delta");
const alpha52 = JSON.parse(readFileSync(path.join(alpha52Vendor, "public.openapi.json"), "utf8"));
const alpha53 = JSON.parse(readFileSync(path.join(alpha53Vendor, "public.openapi.json"), "utf8"));
const abandonPath = "/payments/{payment_id}/paidy-checkout-abandonments";
const abandonSchema = "PaymentPaidyCheckoutAbandonmentRequest";
const abandonment = openApi.paths[abandonPath]?.post;
if (abandonment?.operationId !== "abandonPaidyCheckout" ||
    !isDeepStrictEqual(abandonment.security, [{ userSession: [] }]) ||
    abandonment["x-sms-verification"] !== "required" || abandonment["x-idempotency"] !== "required" ||
    abandonment["x-cache-policy"] !== "private-no-store" || abandonment["x-rate-limit"] !== "user-mutation" ||
    !isDeepStrictEqual(openApi.components.schemas[abandonSchema], {
      type: "object", additionalProperties: false, required: ["result"], properties: {
        result: { type: "string", enum: ["closed", "rejected"] },
      },
    })) {
  throw new Error("Paidy checkout abandonment contract mismatch");
}
const alpha53Normalized = structuredClone(alpha53);
alpha53Normalized.info.version = alpha52.info.version;
delete alpha53Normalized.paths[abandonPath];
delete alpha53Normalized.components.schemas[abandonSchema];
if (!isDeepStrictEqual(alpha53Normalized, alpha52)) throw new Error("Contract changed outside the published Paidy checkout abandonment delta");

// Only the three formally published conversion operations and four schemas are additive.
const alpha54 = JSON.parse(readFileSync(path.join(alpha54Vendor, "public.openapi.json"), "utf8"));
const cvNormalized = structuredClone(alpha54);
cvNormalized.info.version = alpha53.info.version;
for (const [route, method, operationId] of [
  ["/me/conversion-events/pending", "get", "getPendingConversionEvents"],
  ["/me/conversion-events/{id}/claim", "post", "claimConversionEvent"],
  ["/me/conversion-events/{id}/delivered", "post", "deliverConversionEvent"],
]) {
  const operation = openApi.paths[route]?.[method];
  if (operation?.operationId !== operationId || !isDeepStrictEqual(operation.security, [{ userSession: [] }]) ||
      operation["x-sms-verification"] !== "required" || operation["x-cache-policy"] !== "private-no-store" ||
      operation["x-rate-limit"] !== (method === "get" ? "user-read" : "user-mutation") ||
      !archiveText(clientArchive, "package/dist/identity.d.ts").includes(operationId)) {
    throw new Error(`LINE conversion boundary mismatch: ${route}`);
  }
  delete cvNormalized.paths[route];
}
for (const schema of ["ConversionEvent", "PendingConversionEvents", "ConversionEventClaim", "ConversionEventDeliveredRequest"]) {
  if (!cvNormalized.components.schemas[schema]) throw new Error(`LINE conversion schema missing: ${schema}`);
  delete cvNormalized.components.schemas[schema];
}
if (!isDeepStrictEqual(cvNormalized, alpha53)) throw new Error("Contract changed outside the published LINE CV delta");

// Compare the 97 published operations and their paths to the exact predecessor.
const alpha55 = JSON.parse(readFileSync(path.join(alpha55Vendor, "public.openapi.json"), "utf8"));
const alpha57 = JSON.parse(readFileSync(path.join(alpha57Vendor, "public.openapi.json"), "utf8"));
const alpha59 = JSON.parse(readFileSync(path.join(alpha59Vendor, "public.openapi.json"), "utf8"));
const callbackPath = "/auth/external/line/callback";
const alpha60 = JSON.parse(readFileSync(path.join(alpha60Vendor, "public.openapi.json"), "utf8"));
const alpha61 = JSON.parse(readFileSync(path.join(alpha61Vendor, "public.openapi.json"), "utf8"));
const alpha62 = JSON.parse(readFileSync(path.join(alpha62Vendor, "public.openapi.json"), "utf8"));
// Construct the only allowed additive delta, including the public/member split.
const charge = structuredClone(alpha62);
const alpha63 = JSON.parse(readFileSync(path.join(alpha63Vendor, "public.openapi.json"), "utf8"));
const legacy = structuredClone(openApi);
legacy.info.version = alpha63.info.version;
legacy.info.description = alpha63.info.description;
for (const [route, methods] of Object.entries(legacy.paths)) {
  if (!(route in alpha63.paths) && Object.values(methods).every(method => gameOperations.includes(method.operationId))) {
    delete legacy.paths[route];
  }
}
for (const name of Object.keys(legacy.components.schemas)) {
  if (name.startsWith("Game") && !(name in alpha63.components.schemas)) delete legacy.components.schemas[name];
}
if (operationIds(alpha63).size !== 101 || !isDeepStrictEqual(legacy, alpha63)) {
  throw new Error("Unexpected change to pre-game contracts");
}
charge.info.version = "2.0.0-alpha.57";
const chargeSchemas = charge.components.schemas;
for (const [key, anchor, addition] of [
  ["DrawProblemCode", "GACHA_PURCHASE_AMOUNT_NOT_ELIGIBLE", "GACHA_PURCHASE_RIGHT_INSUFFICIENT"],
  ["GachaPresentationReason", "purchase_amount_not_eligible", "purchase_right_insufficient"],
]) {
  const values = chargeSchemas[key].enum;
  values.splice(values.indexOf(anchor) + 1, 0, addition);
}
const settings = {
  unit_amount: { type: "integer", minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
  max_count: { type: ["integer", "null"], minimum: 1, maximum: 1000000 },
  counting_started_at: { $ref: "#/components/schemas/UtcDateTime" },
  closed: { type: "boolean" },
};
const decimal = { type: "string", pattern: "^[0-9]+$" };
const member = {
  ...settings, counted_amount: decimal, earned_count: decimal, used_count: decimal, remaining_count: decimal,
  amount_to_next: { ...decimal, type: ["string", "null"] },
};
function rightSchema(properties) {
  return { type: "object", additionalProperties: false, required: Object.keys(properties), properties };
}
chargeSchemas.PublicGachaPurchaseRight = rightSchema(settings);
chargeSchemas.MemberGachaPurchaseRight = rightSchema(member);
const commonRight = { $ref: "#/components/schemas/PublicGachaPurchaseRight" };
chargeSchemas.GachaDetail.properties.presentation.properties.purchase_right = { oneOf: [commonRight, { type: "null" }] };
chargeSchemas.GachaPresentationState.properties.purchase_right = {
  oneOf: [commonRight, { $ref: "#/components/schemas/MemberGachaPurchaseRight" }, { type: "null" }],
};
if (!isDeepStrictEqual(alpha63, charge)) throw new Error("Unexpected change outside the purchase right contract");
const drawNormalized = structuredClone(alpha62);
if (!isDeepStrictEqual(drawNormalized["x-oripa-draw-prize-display"], {
  change_id: "GRADEATDRAW-20261214", grade_label: "draw_time", name: "currently_corrected",
})) throw new Error("Unexpected draw prize display semantics");
delete drawNormalized["x-oripa-draw-prize-display"];
for (const [schema, field] of [
  ["DrawPrizeReference", "grade_label"], ["DrawPrizeReference", "name"],
  ["DrawResponse", "results"], ["GachaLineupPrize", "grade_label"],
]) {
  const property = drawNormalized.components.schemas[schema].properties[field];
  const previous = alpha61.components.schemas[schema].properties[field];
  if (!property.description || property.description === previous.description) {
    throw new Error(`Missing published description for ${schema}.${field}`);
  }
  if ("description" in previous) property.description = previous.description;
  else delete property.description;
}
drawNormalized.info.version = alpha61.info.version;
if (!isDeepStrictEqual(drawNormalized, alpha61)) throw new Error("Unexpected change outside the published prize display contract");
const displayNormalized = structuredClone(alpha61);
const displaySchemas = displayNormalized.components.schemas;
if (!isDeepStrictEqual(displaySchemas.GachaDetail.properties.effect_series, {
  type: ["string", "null"], enum: ["pokezou", "iseki", "battle", "orika", null],
})) throw new Error("Unexpected effect series contract");
delete displaySchemas.GachaDetail.properties.effect_series;
for (const schema of [displaySchemas.GachaLineupPrize, displaySchemas.DrawPrizeReference]) {
  if (!isDeepStrictEqual(schema.properties.grade_label, { type: ["string", "null"], maxLength: 16 })) {
    throw new Error("Unexpected prize display grade contract");
  }
  delete schema.properties.grade_label;
}
displayNormalized.info.version = alpha60.info.version;
if (!isDeepStrictEqual(displayNormalized, alpha60)) throw new Error("Contract changed outside the published prize display and effect series fields");
const guidanceNormalized = structuredClone(alpha60);
const redirect = guidanceNormalized.paths[callbackPath].get.responses["303"];
const previousRedirect = alpha59.paths[callbackPath].get.responses["303"];
if (!isDeepStrictEqual(redirect.headers.Location.schema, { type: "string", enum: ["/mypage/line", "/line-link/retry"] }) ||
    !generatedTypes.includes('Location?: "/mypage/line" | "/line-link/retry"')) {
  throw new Error("LINE callback guidance Location mismatch");
}
redirect.headers.Location.schema = previousRedirect.headers.Location.schema;
redirect.description = previousRedirect.description;
guidanceNormalized.info.version = alpha59.info.version;
if (!isDeepStrictEqual(guidanceNormalized, alpha59)) throw new Error("Contract changed outside the LINE callback guidance");
const recoveryNormalized = structuredClone(alpha59);
const presentation = recoveryNormalized.components.schemas.LineFriendStatePresentation;
const action = presentation.properties.identity_recovery_action;
if (presentation.required.includes("identity_recovery_action") ||
    !isDeepStrictEqual(action?.properties.code.enum, ["start_identity_reauthentication"]) ||
    !isDeepStrictEqual(action?.properties.label.enum, ["LINEを連携する"]) ||
    action?.properties.href.type !== "null" || !generatedTypes.includes("identity_recovery_action?:")) {
  throw new Error("LINE identity recovery contract mismatch");
}
delete presentation.properties.identity_recovery_action;
recoveryNormalized.info.version = alpha57.info.version;
if (!isDeepStrictEqual(recoveryNormalized, alpha57)) throw new Error("Contract changed outside the LINE recovery action");
const pendingNormalized = structuredClone(alpha57);
const cancel = pendingNormalized.paths["/payments/{payment_id}/cancellations"]?.post;
if (cancel?.operationId !== "cancelPayment" || !isDeepStrictEqual(cancel.security, [{ userSession: [] }]) ||
    !archiveText(clientArchive, "package/dist/payments.d.ts").includes("cancelPayment")) {
  throw new Error("Common cancellation contract mismatch");
}
delete pendingNormalized.paths["/payments/{payment_id}/cancellations"];
pendingNormalized.info.version = alpha55.info.version;
pendingNormalized.components.responses.PaymentProblem.description = alpha55.components.responses.PaymentProblem.description;
const pendingSchemas = pendingNormalized.components.schemas;
delete pendingSchemas.BlockingPayment;
delete pendingSchemas.FirstUserOffer.properties.blocking_payments;
delete pendingSchemas.FirstUserOffer.properties.blocking_payments_truncated;
delete pendingSchemas.PointProduct.properties.blocking_payments;
pendingSchemas.PointProductIneligibleReason.description = alpha55.components.schemas.PointProductIneligibleReason.description;
pendingSchemas.PointProductIneligibleReason.enum = pendingSchemas.PointProductIneligibleReason.enum.filter(reason => reason !== "first_purchase_pending");
if (!isDeepStrictEqual(pendingNormalized, alpha55)) throw new Error("Contract changed outside the pending payment notice delta");

const stripeNormalized = structuredClone(alpha55);
stripeNormalized.info.version = alpha54.info.version;
for (const [suffix, id] of [
  ["stripe-checkout-cancellations", "cancelStripeCheckout"],
  ["stripe-checkout-sessions", "resumeStripeCheckout"],
  ["stripe-sync", "syncStripePayment"],
]) {
  const route = `/payments/{payment_id}/${suffix}`;
  const op = stripeNormalized.paths[route]?.post;
  if (op?.operationId !== id || !isDeepStrictEqual(op.security, [{ userSession: [] }]) ||
      !archiveText(clientArchive, "package/dist/payments.d.ts").includes(id)) {
    throw new Error(`Stripe payment contract mismatch: ${id}`);
  }
  delete stripeNormalized.paths[route];
}
const schemas = stripeNormalized.components.schemas;
delete schemas.PaymentStripeCheckoutAction;
delete schemas.Payment.properties.cancellation_pending;
delete schemas.Payment.properties.provider_sync;
schemas.Payment.properties.next_action.oneOf = schemas.Payment.properties.next_action.oneOf.filter(
  (entry) => entry.$ref !== "#/components/schemas/PaymentStripeCheckoutAction",
);
const option = schemas.PaymentMethodOption.properties;
option.flow.enum = option.flow.enum.filter((flow) => flow !== "stripe_payment_element");
option.unavailable_reason.enum = option.unavailable_reason.enum.filter((reason) => !["email_unverified", "amount_too_small"].includes(reason));
stripeNormalized.components.responses.PaymentProblem.description = alpha54.components.responses.PaymentProblem.description;
if (!isDeepStrictEqual(stripeNormalized, alpha54)) throw new Error("Contract changed outside the published Stripe delta");

// alpha.52 retains the entire Paidy contract and adds only the published LINE fields / redirect.
const lineNormalized = structuredClone(alpha52);
lineNormalized.info.version = alpha51.info.version;
const lineActionCodes = lineNormalized.components.schemas.LineFriendStateActionCode.enum;
if (!isDeepStrictEqual(lineActionCodes, ["start_identity_link", "open_friend_add_url", "start_friendship_recheck", "none"])) {
  throw new Error("LINE recheck action contract mismatch");
}
lineNormalized.components.schemas.LineFriendStateActionCode.enum = lineActionCodes.filter(code => code !== "start_friendship_recheck");
const lineFields = lineNormalized.components.schemas.LineFriendStatePresentation.properties;
if (!isDeepStrictEqual(lineFields.callback_result.enum, ["friendship_check_failed", "reward_apply_failed", "line_auth_failed", null]) ||
    !isDeepStrictEqual(lineFields.reward.required, ["enabled", "point_amount", "granted"]) ||
    lineFields.reward.properties.point_amount.minimum !== 0 ||
    lineFields.secondary_action.anyOf[0].$ref !== "#/components/schemas/LineFriendStateAction" ||
    lineNormalized.paths["/auth/external/line/callback"].get.responses["303"].headers.Location.schema.const !== "/mypage/line") {
  throw new Error("LINE reward, callback or redirect contract mismatch");
}
for (const name of ["reward", "secondary_action", "callback_result"]) delete lineFields[name];
delete lineNormalized.paths["/auth/external/line/callback"].get.responses["303"];
if (!isDeepStrictEqual(lineNormalized, alpha51)) throw new Error("Contract changed outside the published LINE alpha.52 delta");
const sourcePackage = JSON.parse(packageJsonText);
for (const [name, section] of [["@oripa/storefront-client", "dependencies"], ["@oripa/storefront-testkit", "devDependencies"]]) {
  const pin = `file:vendor/oripa/GAMECAT-20261219/${publishedPackages.get(name).file}`;
  if (sourcePackage[section]?.[name] !== pin ||
      !lockfileText.includes(`      '${name}':\n        specifier: ${pin}\n        version: ${pin}\n`)) {
    throw new Error(`Source package/lock exact pin mismatch: ${name}`);
  }
}
if (sourcePackage.pnpm?.overrides?.["@oripa/storefront-client@2.0.0-alpha.64"] !== sourcePackage.dependencies["@oripa/storefront-client"]) {
  throw new Error("Client override version mismatch");
}
const exactClient = sourcePackage.dependencies["@oripa/storefront-client"];
const exactTestkit = sourcePackage.devDependencies["@oripa/storefront-testkit"];
if (!lockfileText.includes(`  '@oripa/storefront-client@${bundleVersion}': ${exactClient}\n`) ||
    !lockfileText.includes(`  '@oripa/storefront-testkit@${exactTestkit}':\n    dependencies:\n      '@oripa/site-schema': ${sourcePackage.devDependencies["@oripa/site-schema"]}\n      '@oripa/storefront-client': ${exactClient}\n`)) {
  throw new Error("Testkit dependency lock mismatch");
}
console.log("artifact-check: passed");
