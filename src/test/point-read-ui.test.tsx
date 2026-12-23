// @vitest-environment-options {"url":"https://ori-poke.com/"}
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiProblemError } from "@oripa/storefront-client";
import { USER_XSRF_COOKIE } from "@oripa/storefront-client/browser";
import {
  PUBLIC_AUTH_FIXTURE,
  PUBLIC_GAME_CATALOG_FIXTURES,
  PUBLIC_GAME_FIXTURES as game,
  PUBLIC_POINT_BALANCE_FIXTURES,
  PUBLIC_POINT_HISTORY_FIXTURES,
  PUBLIC_POINT_PRODUCT_FIXTURES,
  PUBLIC_POINT_READ_PROBLEM_FIXTURES,
} from "@oripa/storefront-testkit";
import { vi } from "vitest";
import MyPointsPage from "@/app/mypage/points/page";
import PointsPage from "@/app/points/page";
import { SessionProvider, useSession } from "@/components/auth/session-provider";
import { GameHost } from "@/components/catalog/game-host";
import { ToastProvider } from "@/components/common/toast-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { PointClientProvider, usePointClient, WALLET_REFRESH_POLICY } from "@/components/points/point-client-provider";
import type { AuthClientAdapter, PointClientAdapter } from "@/lib/platform";
import contract from "../../vendor/oripa/GAMECAT-20261219/public.openapi.json";

const metadata = { idempotency_replayed: false, status: 200 } as const;

function authClient(overrides: Partial<AuthClientAdapter> = {}) {
  return {
    getCurrentSession: vi.fn().mockResolvedValue({ data: PUBLIC_AUTH_FIXTURE.authenticated_session, metadata }),
    getSmsVerificationStatus: vi.fn().mockResolvedValue({ data: { verified: true, phone: null, phone_masked: null, verified_at: null, challenge: null }, metadata }),
    logout: vi.fn(),
    ...overrides,
  } as unknown as AuthClientAdapter;
}

function pointClient(overrides: Partial<PointClientAdapter> = {}) {
  return {
    getWallet: vi.fn().mockResolvedValue({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata }),
    listPointLedgerEntries: vi.fn().mockResolvedValue({ data: PUBLIC_POINT_HISTORY_FIXTURES.multiple, metadata }),
    listPointProducts: vi.fn().mockResolvedValue({ data: PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible, metadata }),
    ...overrides,
  } as PointClientAdapter;
}

function renderPointUi(children: React.ReactNode, point: PointClientAdapter | null = pointClient(), auth = authClient()) {
  return render(
    <ToastProvider>
      <SessionProvider client={auth}>
        <PointClientProvider client={point}>{children}</PointClientProvider>
      </SessionProvider>
    </ToastProvider>,
  );
}

function WalletRefreshProbe() {
  const { refreshWallet } = usePointClient();
  return <button onClick={() => { void refreshWallet(); void refreshWallet(); }} type="button">wallet refresh</button>;
}

function SessionRefreshProbe() {
  const { refreshSession } = useSession();
  return <button onClick={() => void refreshSession()} type="button">session refresh</button>;
}

async function flushAsyncEffects() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function setPageVisibility(value: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, value });
}

describe("SITE-030 Coin history and canonical Wallet presentation", () => {
  afterEach(() => {
    vi.useRealTimers();
    setPageVisibility("visible");
  });

  it("renders Backend history order, signed deltas, and Coin terminology without mutating canonical labels", async () => {
    const originalLabels = PUBLIC_POINT_HISTORY_FIXTURES.multiple.items.map((entry) => entry.reason.label);
    const view = renderPointUi(<MyPointsPage />);
    await waitFor(() => expect(screen.getByLabelText("現在のコイン残高")).toHaveTextContent("1,000"));
    const rows = await screen.findAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByText("ガチャ利用")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("-300")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("景品のコイン交換")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("+50")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("コイン購入")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("+1,000")).toBeInTheDocument();
    expect(view.container.querySelectorAll("time")).toHaveLength(3);
    expect(PUBLIC_POINT_HISTORY_FIXTURES.multiple.items.map((entry) => entry.reason.label)).toEqual(originalLabels);
    expect(view.container).not.toHaveTextContent(/ポイント|\bpt\b/i);
  });

  it("renders a canonical empty history", async () => {
    renderPointUi(<MyPointsPage />, pointClient({
      listPointLedgerEntries: vi.fn().mockResolvedValue({ data: PUBLIC_POINT_HISTORY_FIXTURES.empty, metadata }),
    }));
    expect(await screen.findByText("コイン履歴はありません")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("appends cursor continuation without sorting or exposing the cursor", async () => {
    const listPointLedgerEntries = vi.fn()
      .mockResolvedValueOnce({ data: PUBLIC_POINT_HISTORY_FIXTURES.first_page, metadata })
      .mockResolvedValueOnce({ data: PUBLIC_POINT_HISTORY_FIXTURES.continuation, metadata });
    renderPointUi(<MyPointsPage />, pointClient({ listPointLedgerEntries }));
    fireEvent.click(await screen.findByRole("button", { name: "さらに表示" }));
    await waitFor(() => expect(listPointLedgerEntries).toHaveBeenNthCalledWith(2, {
      cursor: PUBLIC_POINT_HISTORY_FIXTURES.first_page.next_cursor,
      limit: 10,
    }));
    const rows = await screen.findAllByRole("listitem");
    expect(rows.map((row) => row.querySelector("strong")?.textContent)).toEqual(["ガチャ利用", "景品のコイン交換"]);
    expect(screen.queryByText(PUBLIC_POINT_HISTORY_FIXTURES.first_page.next_cursor)).not.toBeInTheDocument();
  });

  it("shares one canonical wallet read across Header, /points, and /mypage/points", async () => {
    const client = pointClient();
    renderPointUi(<><SiteHeader /><PointsPage /><MyPointsPage /></>, client);
    await waitFor(() => expect(screen.getAllByLabelText("現在のコイン残高")).toHaveLength(2));
    const outputs = screen.getAllByLabelText("現在のコイン残高");
    expect(outputs).toHaveLength(2);
    await waitFor(() => expect(outputs.every((output) => output.textContent === "1,000")).toBe(true));
    const headerBalances = screen.getAllByLabelText("コイン残高");
    expect(headerBalances).toHaveLength(2);
    expect(headerBalances.every((item) => item.textContent === "コイン 1,000")).toBe(true);
    expect(client.getWallet).toHaveBeenCalledOnce();
  });

  it("renders every canonical expiry bucket in Backend order with JST date and time", async () => {
    const wallet = PUBLIC_POINT_BALANCE_FIXTURES.canonical_expiry;
    const getWallet = vi.fn().mockResolvedValue({ data: wallet, metadata });
    const view = renderPointUi(<PointsPage />, pointClient({ getWallet }));
    await waitFor(() => expect(screen.getByLabelText("現在のコイン残高")).toHaveTextContent(wallet.total_points.toString()));
    const expiryList = screen.getByRole("list", { name: "7日以内に失効するコイン一覧" });
    const expiryRows = within(expiryList).getAllByRole("listitem");
    expect(expiryRows).toHaveLength(3);
    const formatter = new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tokyo" });
    wallet.expiring_within_7_days.forEach((bucket, index) => {
      expect(expiryRows[index]).toHaveTextContent(`${bucket.amount} コイン`);
      expect(within(expiryRows[index]!).getByText(formatter.format(new Date(bucket.expires_at)))).toHaveAttribute("datetime", bucket.expires_at);
    });
    expect(view.container.querySelectorAll(".coin-balance__expiry li")).toHaveLength(wallet.expiring_within_7_days.length);
    expect(getWallet).toHaveBeenCalledOnce();
  });

  it("uses the canonical empty expiry array without a Frontend expiry decision", async () => {
    renderPointUi(<PointsPage />);
    expect(await screen.findByText("なし", { selector: ".coin-balance__expiry p" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "7日以内に失効するコイン一覧" })).not.toBeInTheDocument();
  });

  it("distinguishes Wallet loading, configuration unavailable, and typed errors", async () => {
    const pending = new Promise<never>(() => undefined);
    const loading = renderPointUi(<PointsPage />, pointClient({ getWallet: vi.fn(() => pending) }));
    expect(await screen.findByText("読み込み中", { selector: ".coin-balance__loading" })).toBeInTheDocument();
    loading.unmount();

    const configuration = renderPointUi(<PointsPage />, null);
    expect(await screen.findByText("エラーが発生しました。運営までお問い合わせください")).toBeInTheDocument();
    configuration.unmount();

    const problem = new ApiProblemError(PUBLIC_POINT_READ_PROBLEM_FIXTURES.unauthenticated);
    renderPointUi(<PointsPage />, pointClient({ getWallet: vi.fn().mockRejectedValue(problem) }));
    expect(await screen.findByText("情報を取得できませんでした。時間をおいて、もう一度お試しください。")).toBeInTheDocument();
    expect(screen.queryByText(problem.title)).not.toBeInTheDocument();
  });

  it("contains Authentication and Session errors without Point or Payment mutation", async () => {
    const client = pointClient();
    const failingAuth = authClient({ getCurrentSession: vi.fn().mockRejectedValue(new Error("fixture session failure")) });
    renderPointUi(<PointsPage />, client, failingAuth);
    expect(await screen.findByText("現在、コイン商品を表示できませんでした、時間をおいて再度お試しください")).toBeInTheDocument();
    expect(client.getWallet).not.toHaveBeenCalled();
    expect(client.listPointProducts).not.toHaveBeenCalled();
    expect(Object.keys(client).filter((key) => /payment|purchase|grant|debit/i.test(key))).toHaveLength(0);
  });

  it("polls the canonical Wallet every 60 seconds only while the page is visible", async () => {
    vi.useFakeTimers();
    setPageVisibility("visible");
    const getWallet = vi.fn().mockResolvedValue({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata });
    renderPointUi(<SiteHeader />, pointClient({ getWallet }));
    await flushAsyncEffects();
    expect(getWallet).toHaveBeenCalledOnce();

    await act(async () => { await vi.advanceTimersByTimeAsync(WALLET_REFRESH_POLICY.pollingIntervalMs); });
    expect(getWallet).toHaveBeenCalledTimes(2);

    setPageVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await act(async () => { await vi.advanceTimersByTimeAsync(WALLET_REFRESH_POLICY.pollingIntervalMs * 3); });
    expect(getWallet).toHaveBeenCalledTimes(2);
  });

  it("refreshes once on foreground when visibilitychange and focus arrive together", async () => {
    vi.useFakeTimers();
    setPageVisibility("visible");
    const getWallet = vi.fn().mockResolvedValue({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata });
    renderPointUi(<SiteHeader />, pointClient({ getWallet }));
    await flushAsyncEffects();
    expect(getWallet).toHaveBeenCalledOnce();

    setPageVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    setPageVisibility("visible");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });
    expect(getWallet).toHaveBeenCalledTimes(2);
  });

  it("keeps a valid balance when a background refresh fails", async () => {
    vi.useFakeTimers();
    setPageVisibility("visible");
    const getWallet = vi.fn()
      .mockResolvedValueOnce({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata })
      .mockRejectedValueOnce(new Error("temporary wallet failure"));
    renderPointUi(<SiteHeader />, pointClient({ getWallet }));
    await flushAsyncEffects();
    expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("コイン 1,000");

    await act(async () => { await vi.advanceTimersByTimeAsync(WALLET_REFRESH_POLICY.pollingIntervalMs); });
    expect(getWallet).toHaveBeenCalledTimes(2);
    expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("コイン 1,000");
  });

  it("refreshes the canonical Wallet after a confirmed mutation event", async () => {
    const refreshed = { ...PUBLIC_POINT_BALANCE_FIXTURES.positive, total_points: 7_654 };
    const getWallet = vi.fn()
      .mockResolvedValueOnce({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata })
      .mockResolvedValueOnce({ data: refreshed, metadata });
    renderPointUi(<SiteHeader />, pointClient({ getWallet }));
    await waitFor(() => expect(getWallet).toHaveBeenCalledOnce());

    document.dispatchEvent(new Event("storefront:wallet-refresh"));

    await waitFor(() => expect(getWallet).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("コイン 7,654"));
  });

  it("coalesces duplicate manual refreshes and queues one canonical read behind an older passive read", async () => {
    let resolveInitial!: (value: { data: typeof PUBLIC_POINT_BALANCE_FIXTURES.positive; metadata: typeof metadata }) => void;
    const initial = new Promise<{ data: typeof PUBLIC_POINT_BALANCE_FIXTURES.positive; metadata: typeof metadata }>((resolve) => { resolveInitial = resolve; });
    const refreshed = { ...PUBLIC_POINT_BALANCE_FIXTURES.positive, total_points: 4_321 };
    const getWallet = vi.fn()
      .mockImplementationOnce(() => initial)
      .mockResolvedValueOnce({ data: refreshed, metadata });
    renderPointUi(<><SiteHeader /><WalletRefreshProbe /></>, pointClient({ getWallet }));
    await waitFor(() => expect(getWallet).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole("button", { name: "wallet refresh" }));
    expect(getWallet).toHaveBeenCalledOnce();
    resolveInitial({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata });
    await waitFor(() => expect(getWallet).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("コイン 4,321"));
  });

  it("supersedes a passive read and its queued manual refresh after a confirmed mutation", async () => {
    const original = { data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata };
    let finish!: (result: typeof original) => void;
    const getWallet = vi.fn().mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce({ data: { ...original.data, total_points: 7654 }, metadata });
    renderPointUi(<><SiteHeader /><WalletRefreshProbe /></>, pointClient({ getWallet }));
    await waitFor(() => expect(getWallet).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "wallet refresh" }));
    document.dispatchEvent(new Event("storefront:wallet-refresh"));
    await waitFor(() => expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("7,654"));
    await act(async () => finish(original));
    expect(getWallet).toHaveBeenCalledTimes(2);
    expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("7,654");
  });

  it("ignores a late mutation read after switching members", async () => {
    const session = PUBLIC_AUTH_FIXTURE.authenticated_session;
    const auth = authClient({ getCurrentSession: vi.fn().mockResolvedValueOnce({ data: session, metadata })
      .mockResolvedValueOnce({ data: { ...session, user: { ...session.user, id: "other-member" } }, metadata }) });
    const original = { data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata };
    let finish!: (result: typeof original) => void;
    const getWallet = vi.fn().mockResolvedValueOnce(original)
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce({ data: { ...original.data, total_points: 2345 }, metadata });
    renderPointUi(<><SiteHeader /><SessionRefreshProbe /></>, pointClient({ getWallet }), auth);
    await waitFor(() => expect(getWallet).toHaveBeenCalledOnce());
    document.dispatchEvent(new Event("storefront:wallet-refresh"));
    expect(getWallet).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "session refresh" }));
    await waitFor(() => expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("2,345"));
    await act(async () => finish(original));
    expect(screen.getAllByLabelText("コイン残高")[0]).toHaveTextContent("2,345");
  });

  it.each(["normal", "delayed", "failed"])("syncs both headers after game commits with a %s spin wallet read", async (mode) => {
    const origin = "https://game.ori-poke.com";
    const id = "00000000-0000-4000-8000-000000000001";
    const { playerKey, gameVersion } = game.session;
    const { spinRequestId, roundId } = game.playing;
    const wallet = (total: number) => ({ data: { ...PUBLIC_POINT_BALANCE_FIXTURES.positive,
      total_points: total, paid_points: total, free_points: 0 }, metadata });
    let finish!: (value: ReturnType<typeof wallet>) => void;
    const pending = new Promise<ReturnType<typeof wallet>>(resolve => { finish = resolve; });
    const getWallet = vi.fn().mockResolvedValueOnce(wallet(31567))
      .mockImplementationOnce(async () => {
        if (mode === "failed") throw new Error("wallet offline");
        return mode === "delayed" ? pending : wallet(31267);
      })
      .mockResolvedValueOnce(wallet(31767));
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", window.location.origin);
    vi.stubEnv("NEXT_PUBLIC_GAME_ORIGIN", origin);
    vi.stubEnv("NEXT_PUBLIC_PLATFORM_API_BASE_URL", contract.servers[0]!.url);
    document.cookie = USER_XSRF_COOKIE + "=" + "a".repeat(64) + "; Path=/; Secure";
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/auth/session")) return Response.json(PUBLIC_AUTH_FIXTURE.authenticated_session);
      switch (url.split("/").at(-1)) {
        case id: return Response.json(PUBLIC_GAME_CATALOG_FIXTURES.detail);
        case "session": return Response.json({ ...game.session, balanceCoin: 31567 });
        case "balance": return Response.json({ outcome: "balance", playerKey, balanceCoin: 31567, balanceSeq: 1 });
        case "spins": return Response.json({ ...game.playing, betCoin: 300, balanceCoin: 31267 });
        case "card-action": return Response.json(mode === "normal" ? { ...game.converted, balanceCoin: 31767 }
          : { ...game.converted, balanceCoin: undefined, balanceSeq: undefined });
        default: throw new Error("Unexpected game request");
      }
    });
    try {
      renderPointUi(<><SiteHeader /><GameHost id={id} /></>, pointClient({ getWallet }));
      const frame = await screen.findByTitle<HTMLIFrameElement>("ゲームオリパ");
      const source = frame.contentWindow!;
      const send = vi.spyOn(source, "postMessage").mockImplementation(() => {});
      const emit = (data: object) => act(async () => {
        window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
      });
      const headers = (amount: string) => {
        const labels = screen.getAllByLabelText("コイン残高");
        expect(labels).toHaveLength(2);
        for (const label of labels) expect(label).toHaveTextContent("コイン " + amount);
      };
      await emit({ type: "ready", version: gameVersion, interfaceVersions: [1] });
      headers("31,567");
      await emit({ type: "spinRequest", playerKey, requestId: spinRequestId, betCoin: 300 });
      expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ type: "balanceUpdate", balanceCoin: 31267 }), origin);
      expect(getWallet).toHaveBeenCalledTimes(2);
      headers(mode === "normal" ? "31,267" : "31,567");
      await emit({ type: "cardAction", playerKey, spinRequestId, roundId, requestId: "convert-01", action: "convert" });
      expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ type: "cardActionAck", action: "convert" }), origin);
      expect(getWallet).toHaveBeenCalledTimes(3);
      headers("31,767");
      await act(async () => finish(wallet(31267)));
      headers("31,767");
    } finally {
      document.cookie = USER_XSRF_COOKIE + "=; Max-Age=0; Path=/; Secure";
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("cleans up polling and foreground listeners on unmount", async () => {
    vi.useFakeTimers();
    setPageVisibility("visible");
    const getWallet = vi.fn().mockResolvedValue({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata });
    const view = renderPointUi(<SiteHeader />, pointClient({ getWallet }));
    await flushAsyncEffects();
    expect(getWallet).toHaveBeenCalledOnce();
    view.unmount();

    await act(async () => { await vi.advanceTimersByTimeAsync(WALLET_REFRESH_POLICY.pollingIntervalMs * 2); });
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("storefront:wallet-refresh"));
    expect(getWallet).toHaveBeenCalledOnce();
  });
});
