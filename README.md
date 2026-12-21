# Luxe Pack Storefront

Independent customer-facing Storefront for Luxe Pack. The application uses Next.js App Router and keeps Platform communication behind the version-pinned `@oripa/storefront-client` boundary.

## Local commands

```text
corepack enable
pnpm install --frozen-lockfile
pnpm dev
pnpm validate
```

Required runtime versions are Node `22.24.0` and pnpm `10.12.1`.

Set `NEXT_PUBLIC_APP_NAME=OripaZ` in the existing environment used to start
development and to build the Storefront. Header and Footer use this public name
without a brand-name fallback. Next.js embeds it in the client bundle at build
time, so changing a deployed name requires a new build and artifact activation.

## Platform client

The current Client/Testkit artifacts are vendored at
`vendor/oripa/GAMECAT-20261219` and fixed to version `2.0.0-alpha.64` using
Repository-relative `file:` dependencies. The minimum Public API contract is `2.0.0-alpha.58`. Historical bundles remain immutable. Run
`pnpm artifact:check` to verify the Manifest, SHA-256 values, package identities,
archive paths, Lifecycle Script boundary, and absence of server-specific file
dependencies.

The [alpha.64 release](vendor/oripa/GAMECAT-20261219/PROVENANCE.md) provides the
game client and catalog. The direct game detail route needs matching public
site and game origins at build time, as well as the existing HTTPS asset origin.
Use the approved game origin for the site. Unknown pairs fail closed. The game
is served independently and controls its own framing policy. The host handles
connection and recovery only. Draw decisions and balances come from Platform.

The [alpha.63 release](vendor/oripa/ORIPA-20261211/PROVENANCE.md) adds purchase-based
draw rights to regular gachas. Public details explain the purchase threshold and
the separate coin cost. Cards use the authenticated list response. Detail and
draw-again controls use the current presentation, including allowed counts and
sale state. Returning from a purchase or receiving the purchase-right conflict
refreshes the current conditions. Adoption requires a compatible Platform with
migration 000125 and Public alpha.57 before preview acceptance.

Browser authentication is exposed only through `src/lib/platform`. The canonical
client owns endpoint paths, cookie credentials, CSRF initialization, protocol
headers, generated request/response types, and Problem Details parsing. React
Components do not reproduce those details and never persist authentication values.

Set the public `NEXT_PUBLIC_PLATFORM_API_BASE_URL` only in an approved runtime.
Without it, the build still succeeds and the UI reports that Platform
configuration is unavailable. MIG-061Z established the Platform Public Origin
and same-Origin API proxy; deploying the Storefront application at that Origin
is handled by the separate Preview deployment runbook.

Footer `INFORMATION` links use the generated public Content
`listFooterPages()` contract. The Backend returns only currently public Pages
enabled for the Footer in its canonical order; the Storefront uses returned
titles and slugs without filtering, sorting, or maintaining a local Footer list.
An empty collection or read failure leaves the rest of the Footer usable.

## Public catalog

Public home and gacha-list reads use the same pinned browser transport through the
`src/lib/platform` Public Catalog adapter. The UI consumes only generated Client
types for banners, categories, gacha summaries, cursor metadata, and notice
summaries. Catalog loading does not wait for Session resolution. Missing runtime
configuration is rendered as an explicit state and does not fall back to invented
data.

MIG-062G adds Backend-authoritative Catalog presentation to every returned Gacha.
Cards retain ended, sold-out, and authenticated-ineligible entries in Backend
order, render the generated sale/eligibility presentation, and use only generated
display flags to omit Point, total-count, and Draw-count facts. The Frontend does
not derive state from dates, remaining units, audience, or Session fields.

`/gachas/[slug]` combines the canonical detail read with MIG-061Y
`getGachaPresentation`. The returned sale state, eligibility, allowed draw
counts, daily limit, reason, and CTA state are authoritative. SITE-004 does not
perform a Draw mutation or infer Point insufficiency.

SITE-005 connects that canonical CTA to the generated Browser-safe Draw Client.
The Client owns Cookie/CSRF protocol handling, while the UI owns only a transient
canonical Idempotency Key for one operation. `/draws/[drawRequestId]/result`
always reloads the completed response with `getDrawRequest`; it does not resubmit
the mutation or optimistically update Point and Prize state.

`/mypage/draws` uses the same generated Draw Client for the read-only Current
User Gacha History contract. Each row renders the returned Historical Gacha
title／presentation image, occurred time, requested／executed counts, and
Backend status label. Pages are appended in returned order and the opaque
cursor is passed back unchanged; Current Gacha data is never used to rewrite a
historical row.

`/mypage/line` combines the existing canonical External Identity collection with
MIG-062W `getLineFriendState`. The Backend-returned status, LINE-user decision,
and primary action presentation remain authoritative. The Storefront does not
derive eligibility, status labels, or actions from identity or friendship flags;
unknown actions and cross-contract inconsistencies fail closed without a fallback
journey.

MIG-062Z extends the generated current-user Wallet read with the Backend-owned
`expiring_within_7_days` presentation. Header, `/points`, and `/mypage/points`
use the canonical `total_points`; the two pages also render every returned
expiry bucket and format its `expires_at` in `Asia/Tokyo`. The Storefront does
not rebuild totals, compare expiry timestamps, apply a seven-day window, filter
or aggregate buckets, or derive a balance from Ledger entries. User-facing
currency terminology is presented as Coin while canonical Point identifiers,
routes, operations, and response fields remain unchanged.

MIG-062J keeps large Draw options fully Backend-authoritative. The detail UI
renders every returned `allowed_draw_counts` entry, including optional 100／1000,
without comparing it to remaining units. The mutation sends the selected
requested count unchanged; result presentation uses canonical `executed_count`
and does not assume it equals `requested_count`.

## Prize inventory

`/mypage/prizes` uses generated `presentation` and `allowed_actions` fields.
Selection and bulk action visibility follow Backend-returned action states.
SITE-012 connects those actions to the MIG-062E Browser-safe Prize fulfillment
client for address, shipping, and point-exchange operations. Caller Idempotency
Keys, typed problems, and canonical read reconciliation are used without
inferring actions from status/dates or optimistically updating Prize/Point state.

## Production artifact inputs

Dispatch the existing `production-artifact.yml` workflow on protected `main`
with both required non-secret inputs: `site_url` (canonical HTTPS origin without
trailing slash) and `app_name` (public application name). Each build explicitly
sets `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_APP_NAME` from these inputs; an absent,
empty, or whitespace-only application name fails before dependency install/build.
Do not use a GitHub Variable, Secret, or a production runtime env file as the
application-name build authority.

The existing artifact manifest records the effective value as `app_name`, alongside
`site_url`, source/tree/workflow SHAs, Build ID, architecture, and timestamp. Package
and re-download verification compare both public inputs with the manifest, and the
handoff summary records `NEXT_PUBLIC_APP_NAME`. Artifact creation does not activate
Production; activation requires a separate Human-authorized operation.
# OLD Test Node security maintenance

Node is pinned to 22.24.0 with pnpm 10.12.1, Next.js 16.4.5 and the formal
alpha.63 Client/Testkit. This Source update does not replace
the shared host Node or authorize any Runtime activation.

After Source Merge and OLD Test Source Authority approval, reuse the existing
OLD Test Build helper for one new GTM-OFF Build. Put the verified official
linux-x64 distribution in a root-owned, version-specific OLD Test toolchain
directory. Verify its archive against the signed SHASUMS with the official
Node release keyring before extraction. Never rewrite historical manifests.

Use the dedicated binary's absolute path and prepend its directory to the
isolated Build PATH (including pnpm child processes). Before Build, run:

```sh
/absolute/versioned/node scripts/verify-old-test-node.mjs /absolute/versioned/node
```

After Build, pass the new private manifest as the third argument. Its
`node_version` must be `v22.24.0`, dependency versions must match and GTM must
remain disabled. The existing Canonical verifier still validates Source, Tree,
Build ID, file digests and formal package provenance; this check supplements it.

Prepare systemd ExecStart using that same absolute binary (not an `env node`
lookup). Bind the executable's SHA256 and resolved path into the private exact
preparation evidence. Before activation, verify the release user's execution
permissions and the systemd command. After activation, compare `/proc/PID/exe`
and the running executable version with that evidence. Source, manifest and
runtime must all agree. Retain the old unit, executable and complete Build for
Canonical rollback. Never use the old 22.22.3 Build as a newly built artifact.

Public CI/production-artifact/readiness pins change for future jobs after
merge. Existing Production Source Authorities, Artifacts, manifests and running
services are unchanged and require their own explicit release authorization.
