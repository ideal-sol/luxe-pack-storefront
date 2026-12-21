import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiProblemError, StorefrontTransportError } from "@oripa/storefront-client";
import {
  PUBLIC_AUTH_FIXTURE,
  PUBLIC_GAME_CATALOG_FIXTURES as game,
  PUBLIC_DRAW_HISTORY_FIXTURES,
  PUBLIC_DRAW_HISTORY_PROBLEM_FIXTURES,
} from "@oripa/storefront-testkit";
import { vi } from "vitest";
import { MemberRouteAccess } from "@/components/auth/member-access";
import { SessionProvider } from "@/components/auth/session-provider";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import { DrawHistoryPage } from "@/components/draw/draw-history-page";
import type { AuthClientAdapter, DrawClientAdapter } from "@/lib/platform";

const navigation = vi.hoisted(() => ({ pathname: "/mypage/draws" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useRouter: () => ({ replace: vi.fn() }) }));

const metadata = { idempotency_replayed: false, status: 200 } as const;

function authClient(overrides: Partial<AuthClientAdapter> = {}) {
  return {
    getCurrentSession: vi.fn().mockResolvedValue({ data: PUBLIC_AUTH_FIXTURE.authenticated_session, metadata }),
    getSmsVerificationStatus: vi.fn().mockResolvedValue({ data: { verified: true }, metadata }),
    logout: vi.fn(),
    ...overrides,
  } as unknown as AuthClientAdapter;
}

function drawClient(overrides: Partial<DrawClientAdapter> = {}) {
  return {
    createDraw: vi.fn(),
    getDrawRequest: vi.fn(),
    listGameDraws: vi.fn().mockResolvedValue({ data: { items: [], nextCursor: null }, metadata }),
    listDrawHistory: vi.fn().mockResolvedValue({ data: PUBLIC_DRAW_HISTORY_FIXTURES.multiple, metadata }),
    ...overrides,
  } as DrawClientAdapter;
}

function renderHistory(draw = drawClient(), auth = authClient(), routed = false) {
  navigation.pathname = "/mypage/draws";
  const history = <DrawClientProvider client={draw}><DrawHistoryPage /></DrawClientProvider>;
  return render(
    <SessionProvider client={auth}>
      {routed ? <MemberRouteAccess>{history}</MemberRouteAccess> : history}
    </SessionProvider>,
  );
}

describe("SITE-028 current-user Gacha history", () => {
  it("renders Historical Gacha presentation, occurred time, counts, and Backend status in returned order", async () => {
    const client = drawClient();
    const view = renderHistory(client);
    const rows = await screen.findAllByRole("listitem");

    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByRole("heading", { name: "Fixture Catalog Gacha" })).toBeInTheDocument();
    expect(within(rows[0]!).getByRole("img", { name: "Fixtureガチャ" }).getAttribute("src")
      ?.endsWith(PUBLIC_DRAW_HISTORY_FIXTURES.multiple.items[0]!.gacha.presentation_asset!.path)).toBe(true);
    expect(within(rows[0]!).getByText("2回")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("完了")).toHaveAttribute("data-status-code", "completed");
    expect(within(rows[1]!).getAllByText("5回")).toHaveLength(2);
    expect(within(rows[2]!).getAllByText("1回")).toHaveLength(2);
    expect(view.container.querySelectorAll("time")).toHaveLength(3);
    expect(screen.queryByText(/一部|partial|差分/i)).not.toBeInTheDocument();
    expect(client.listDrawHistory).toHaveBeenCalledWith({ limit: 10 });
    expect(client.createDraw).not.toHaveBeenCalled();
    expect(client.getDrawRequest).not.toHaveBeenCalled();
  });

  it("renders an empty canonical history", async () => {
    renderHistory(drawClient({
      listDrawHistory: vi.fn().mockResolvedValue({ data: PUBLIC_DRAW_HISTORY_FIXTURES.empty, metadata }),
    }));
    expect(await screen.findByText("オリパ履歴はありません")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("appends the opaque cursor continuation without sorting or exposing the cursor", async () => {
    const listDrawHistory = vi.fn()
      .mockResolvedValueOnce({ data: PUBLIC_DRAW_HISTORY_FIXTURES.first_page, metadata })
      .mockResolvedValueOnce({ data: PUBLIC_DRAW_HISTORY_FIXTURES.continuation, metadata });
    renderHistory(drawClient({ listDrawHistory }));

    fireEvent.click(await screen.findByRole("button", { name: "さらに表示" }));
    await waitFor(() => expect(listDrawHistory).toHaveBeenNthCalledWith(2, {
      cursor: PUBLIC_DRAW_HISTORY_FIXTURES.first_page.next_cursor,
      limit: 10,
    }));
    const rows = await screen.findAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByText("2回")).toBeInTheDocument();
    expect(within(rows[1]!).getAllByText("5回")).toHaveLength(2);
    expect(within(rows[2]!).getAllByText("1回")).toHaveLength(2);
    expect(screen.queryByText(PUBLIC_DRAW_HISTORY_FIXTURES.first_page.next_cursor)).not.toBeInTheDocument();
  });

  it("contains a continuation error and keeps already returned history visible", async () => {
    const listDrawHistory = vi.fn()
      .mockResolvedValueOnce({ data: PUBLIC_DRAW_HISTORY_FIXTURES.first_page, metadata })
      .mockRejectedValueOnce(new Error("fixture continuation failure"));
    renderHistory(drawClient({ listDrawHistory }));

    fireEvent.click(await screen.findByRole("button", { name: "さらに表示" }));
    expect(await screen.findByText("予期しない問題が発生しました。時間をおいて、もう一度お試しください。")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("distinguishes Session loading, History loading, and read errors", async () => {
    const pendingSession = new Promise<never>(() => undefined);
    const sessionLoading = renderHistory(drawClient(), authClient({ getCurrentSession: vi.fn(() => pendingSession) }));
    expect(screen.getByRole("status")).toHaveTextContent("オリパ履歴を読み込み中");
    sessionLoading.unmount();

    const pendingHistory = new Promise<never>(() => undefined);
    const historyLoading = renderHistory(drawClient({ listDrawHistory: vi.fn(() => pendingHistory) }));
    expect(await screen.findByRole("status")).toHaveTextContent("オリパ履歴を読み込み中");
    historyLoading.unmount();

    renderHistory(drawClient({ listDrawHistory: vi.fn().mockRejectedValue(new Error("fixture read failure")) }));
    expect(await screen.findByText("オリパ履歴を取得できませんでした")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "再読み込み" })).toBeInTheDocument();
  });

  it("renders login state for an anonymous Session without issuing a history read", async () => {
    const client = drawClient();
    renderHistory(client, authClient({
      getCurrentSession: vi.fn().mockResolvedValue({ data: PUBLIC_AUTH_FIXTURE.anonymous_session, metadata }),
    }));
    expect(await screen.findByText("ログインしてください")).toBeInTheDocument();
    expect(client.listDrawHistory).not.toHaveBeenCalled();
  });

  it.each([
    PUBLIC_DRAW_HISTORY_PROBLEM_FIXTURES.unauthenticated,
    { ...PUBLIC_DRAW_HISTORY_PROBLEM_FIXTURES.unauthenticated, code: "SESSION_EXPIRED", title: "The session has expired." },
  ])("renders login state for canonical $code history problems", async (problem) => {
    renderHistory(drawClient({
      listDrawHistory: vi.fn().mockRejectedValue(new ApiProblemError(problem)),
    }));
    expect(await screen.findByText("ログインしてください")).toBeInTheDocument();
  });

  it("contains a Session error without issuing a Draw read or mutation", async () => {
    const client = drawClient();
    renderHistory(client, authClient({ getCurrentSession: vi.fn().mockRejectedValue(new Error("fixture session failure")) }));
    expect(await screen.findByText("現在、オリパ履歴を表示できません、時間をおいて再度お試しください")).toBeInTheDocument();
    expect(client.listDrawHistory).not.toHaveBeenCalled();
    expect(client.createDraw).not.toHaveBeenCalled();
  });

  it("uses the approved connection copy without technical labels", async () => {
    renderHistory(drawClient(), null as unknown as AuthClientAdapter);
    expect(await screen.findByText("オリパ履歴を確認できませんでした、時間をおいて再度お試しください")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/CONFIGURATION|オリパ履歴への接続/);
  });

  it.each([
    ["mobile", 390],
    ["desktop", 1280],
  ])("keeps canonical history content present at the %s viewport", async (_, width) => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    renderHistory();
    expect(await screen.findAllByRole("listitem")).toHaveLength(3);
    expect(screen.getAllByText("完了")).toHaveLength(3);
    expect(screen.getAllByRole("img", { name: "Fixtureガチャ" })).toHaveLength(3);
  });
});

it("renders new history thumbnails through CloudFront without a draw mutation", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL", "https://cdn.example.test");
  try {
    const data = { ...PUBLIC_DRAW_HISTORY_FIXTURES.multiple, items: PUBLIC_DRAW_HISTORY_FIXTURES.multiple.items.map((item, index) => ({
      ...item, gacha: { ...item.gacha, presentation_asset: item.gacha.presentation_asset ? { ...item.gacha.presentation_asset, path: `/gacha/history_${index}.webp` } : null },
    })) };
    const client = drawClient({ listDrawHistory: vi.fn().mockResolvedValue({ data, metadata }) });
    renderHistory(client);
    const rows = await screen.findAllByRole("listitem");
    expect(rows[0]!.querySelector("img")).toHaveAttribute("src", "https://cdn.example.test/gacha/history_0.webp");
    expect(client.createDraw).not.toHaveBeenCalled();
  } finally { vi.unstubAllEnvs(); }
});

describe("member game history", () => {
  const old = { ...game.history.items[0]!, title: "旧会員の鉱山", name: "現在の景品名（PSA10）", gradeLabel: "PSA10",
    occurredAt: "2020-01-01T15:00:00Z" };
  const page = { data: { items: [old], nextCursor: "opaque+/" }, metadata };
  const rejected = (status: number) => new ApiProblemError({
    code: status === 401 ? "SESSION_EXPIRED" : "FORBIDDEN", request_id: "request-history", status,
    title: "Forbidden", type: "about:blank", retryable: false,
  });
  it("keeps game-only history, snapshot grade, points, JST and API ordering through a failed continuation", async () => {
    const listGameDraws = vi.fn().mockResolvedValueOnce(page).mockRejectedValueOnce(new Error()).mockResolvedValue({
      data: { items: [{ ...old, title: "次の回", roundId: "round-two", gradeLabel: null, name: "次の景品" }], nextCursor: null }, metadata,
    });
    const client = drawClient({ listGameDraws, listDrawHistory: vi.fn().mockResolvedValue({ data: PUBLIC_DRAW_HISTORY_FIXTURES.empty }) });
    const { container } = renderHistory(client);
    await screen.findByText("現在の景品名");
    expect(screen.getByText("PSA10")).toBeInTheDocument();
    expect(screen.getByText("100 pt")).toBeInTheDocument();
    expect(container.querySelector("time")).toHaveTextContent("2020/01/02 0:00");
    fireEvent.click(screen.getByText("ゲーム履歴をさらに表示"));
    await waitFor(() => expect(container.querySelector(".draw-history__continuation-error")).toBeInTheDocument());
    fireEvent.click(screen.getByText("ゲーム履歴をさらに表示"));
    await screen.findByText("次の回");
    expect([...container.querySelectorAll("li h2")].map(h => h.textContent)).toEqual(["旧会員の鉱山", "次の回"]);
    expect(container.querySelectorAll(".prize-grade-badge")).toHaveLength(1);
    expect(listGameDraws).toHaveBeenLastCalledWith({ limit: 10, cursor: "opaque+/" });
    expect(screen.queryByRole("link")).toBeNull();
    expect(client.getDrawRequest).not.toHaveBeenCalled();
  });

  it.each([401, 403])("clears both lists on a current %s", async status => {
    const listGameDraws = vi.fn().mockResolvedValueOnce(page).mockRejectedValue(rejected(status));
    renderHistory(drawClient({ listGameDraws }));
    fireEvent.click(await screen.findByText("ゲーム履歴をさらに表示"));
    await screen.findByText("ログインしてください");
    expect(screen.queryByRole("list")).toBeNull();
  });

  const session = PUBLIC_AUTH_FIXTURE.authenticated_session;
  const second = { ...session, user: { ...session.user, id: "another" } };
  const next = { data: { ...page.data, items: [{ ...old, title: "新会員の鉱山" }] }, metadata };

  function pendingResponse() {
    let resolve!: (value: unknown) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
    return { promise, resolve, reject };
  }

  async function readyHistory() {
    const getCurrentSession = vi.fn().mockResolvedValue({ data: session });
    const listDrawHistory = vi.fn().mockResolvedValue({ data: PUBLIC_DRAW_HISTORY_FIXTURES.first_page, metadata });
    const listGameDraws = vi.fn().mockResolvedValue(page);
    const auth = authClient({ getCurrentSession });
    const view = renderHistory(drawClient({ listDrawHistory, listGameDraws }), auth, true);
    await screen.findByText("さらに表示");
    await screen.findByText("ゲーム履歴をさらに表示");
    return { view, auth, getCurrentSession, listDrawHistory, listGameDraws };
  }

  it.each([
    ["normal", 401], ["normal", 403], ["game", 401], ["game", 403],
    ["transport", 401], ["transport", 403],
  ] as const)("removes both histories before checking a current %s %i", async (kind, status) => {
    const { view, getCurrentSession, listDrawHistory, listGameDraws } = await readyHistory();
    const proof = pendingResponse();
    const history = kind === "normal" ? listDrawHistory : listGameDraws;
    const error = kind === "transport"
      ? new StorefrontTransportError("HTTP_ERROR", "Denied", { metadata: { ...metadata, status } })
      : rejected(status);
    history.mockRejectedValueOnce(error);
    getCurrentSession.mockClear().mockResolvedValueOnce({ data: session }).mockReturnValueOnce(proof.promise);
    fireEvent.click(screen.getByText(kind === "normal" ? "さらに表示" : "ゲーム履歴をさらに表示"));
    await waitFor(() => expect(getCurrentSession).toHaveBeenCalledTimes(2));
    expect(history).toHaveBeenCalledTimes(2);
    expect(view.container.querySelector(".history-sections")).toBeNull();
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("ログインしてください")).toBeNull();
    await act(async () => proof.resolve({ data: session }));
    expect(await screen.findByText("ログインしてください")).toBeInTheDocument();
    expect(history).toHaveBeenCalledTimes(2);
  });

  it.each(["success", "failure", "denial"])("drops a parallel %s while confirming a denial", async outcome => {
    const { getCurrentSession, listDrawHistory, listGameDraws } = await readyHistory();
    const other = pendingResponse();
    const proof = pendingResponse();
    listDrawHistory.mockReturnValueOnce(other.promise);
    fireEvent.click(screen.getByText("さらに表示"));
    await waitFor(() => expect(listDrawHistory).toHaveBeenCalledTimes(2));
    getCurrentSession.mockClear().mockResolvedValueOnce({ data: session }).mockReturnValueOnce(proof.promise);
    listGameDraws.mockRejectedValueOnce(rejected(403));
    fireEvent.click(screen.getByText("ゲーム履歴をさらに表示"));
    await waitFor(() => expect(getCurrentSession).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("list")).toBeNull();
    await act(async () => {
      if (outcome === "success") other.resolve({ data: PUBLIC_DRAW_HISTORY_FIXTURES.continuation });
      else other.reject(outcome === "denial" ? rejected(401) : new Error());
    });
    expect(getCurrentSession).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    listGameDraws.mockResolvedValue(next);
    listDrawHistory.mockResolvedValue({ data: PUBLIC_DRAW_HISTORY_FIXTURES.empty });
    getCurrentSession.mockResolvedValue({ data: second });
    await act(async () => proof.resolve({ data: second }));
    await screen.findByText("新会員の鉱山");
    await screen.findByText("オリパ履歴はありません");
    expect(listGameDraws).toHaveBeenLastCalledWith({ limit: 10 });
    expect(listDrawHistory).toHaveBeenLastCalledWith({ limit: 10 });
  });

  it.each(["resume", "leave"])("ignores an old denial confirmation after %s", async action => {
    const { view, auth, getCurrentSession, listGameDraws } = await readyHistory();
    const proof = pendingResponse();
    getCurrentSession.mockClear().mockResolvedValueOnce({ data: session }).mockReturnValueOnce(proof.promise);
    listGameDraws.mockRejectedValueOnce(rejected(401)).mockResolvedValue(next);
    fireEvent.click(screen.getByText("ゲーム履歴をさらに表示"));
    await waitFor(() => expect(getCurrentSession).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("list")).toBeNull();
    if (action === "resume") {
      getCurrentSession.mockResolvedValue({ data: second });
      fireEvent(document, new Event("visibilitychange"));
    } else {
      navigation.pathname = "/mypage";
      view.rerender(<SessionProvider client={auth}><MemberRouteAccess>別画面</MemberRouteAccess></SessionProvider>);
    }
    const label = action === "resume" ? "新会員の鉱山" : "別画面";
    await screen.findByText(label);
    await act(async () => proof.resolve({ data: session }));
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText("ログインしてください")).toBeNull();
  });

  it("offers recovery without old rows when checking a denial times out", async () => {
    const { getCurrentSession, listGameDraws } = await readyHistory();
    listGameDraws.mockRejectedValueOnce(rejected(401)).mockResolvedValue(next);
    getCurrentSession.mockResolvedValueOnce({ data: session })
      .mockRejectedValueOnce(new StorefrontTransportError("TIMEOUT", "timeout"));
    fireEvent.click(screen.getByText("ゲーム履歴をさらに表示"));
    const retry = await screen.findByRole("button", { name: "再試行" });
    expect(screen.queryByRole("list")).toBeNull();
    getCurrentSession.mockResolvedValue({ data: second });
    fireEvent.click(retry);
    await screen.findByText("新会員の鉱山");
    expect(listGameDraws).toHaveBeenLastCalledWith({ limit: 10 });
  });

  it.each(["normal", "game"])("starts both sections over on a silent switch before %s retry", async failed => {
    const getCurrentSession = vi.fn().mockResolvedValue({ data: session });
    const listDrawHistory = vi.fn().mockResolvedValue({ data: PUBLIC_DRAW_HISTORY_FIXTURES.empty });
    const listGameDraws = vi.fn().mockResolvedValue(next);
    if (failed === "game") {
      listGameDraws.mockRejectedValueOnce(new Error());
      listDrawHistory.mockResolvedValueOnce({ data: PUBLIC_DRAW_HISTORY_FIXTURES.first_page });
    } else {
      listDrawHistory.mockRejectedValueOnce(new Error());
      listGameDraws.mockResolvedValueOnce(page);
    }
    renderHistory(drawClient({ listDrawHistory, listGameDraws }), authClient({ getCurrentSession }), true);
    await screen.findByRole("listitem");
    getCurrentSession.mockResolvedValue({ data: second });
    fireEvent.click(await screen.findByText("再読み込み"));
    await screen.findByText("新会員の鉱山");
    await screen.findByText("オリパ履歴はありません");
    expect(screen.queryByText(old.title)).toBeNull();
    expect(listGameDraws.mock.calls).toEqual([[{ limit: 10 }], [{ limit: 10 }]]);
    expect(listDrawHistory.mock.calls).toEqual([[{ limit: 10 }], [{ limit: 10 }]]);
  });

  it("withholds a continuation until confirmed and clears both on a failed confirmation", async () => {
    let release!: () => void;
    const getCurrentSession = vi.fn().mockResolvedValue({ data: session });
    const listGameDraws = vi.fn().mockResolvedValueOnce(page).mockResolvedValue(next);
    renderHistory(drawClient({ listGameDraws }), authClient({ getCurrentSession }), true);
    await screen.findByText(old.title);
    await screen.findByText("利用履歴");
    getCurrentSession.mockResolvedValueOnce({ data: session }).mockImplementationOnce(() =>
      new Promise((_, reject) => { release = () => reject(new Error()); }));
    fireEvent.click(screen.getByText("ゲーム履歴をさらに表示"));
    await waitFor(() => expect(release).toBeDefined());
    expect(screen.queryByText("新会員の鉱山")).toBeNull();
    await act(async () => release());
    expect(screen.queryByRole("list")).toBeNull();
    getCurrentSession.mockResolvedValue({ data: second });
    fireEvent.click(screen.getByText("再試行"));
    await screen.findByText("新会員の鉱山");
    expect(listGameDraws).toHaveBeenLastCalledWith({ limit: 10 });
  });

  it.each(["auth", "sms"])("keeps listening during %s and ignores a stale rejection", async pending => {
    let release!: () => void;
    const getCurrentSession = vi.fn().mockResolvedValue({ data: session });
    const getSmsVerificationStatus = vi.fn().mockResolvedValue({ data: { verified: true } });
    const listGameDraws = vi.fn().mockResolvedValueOnce(page).mockResolvedValue(next);
    const auth = authClient({ getCurrentSession, getSmsVerificationStatus });
    const view = renderHistory(drawClient({ listGameDraws }), auth, true);
    await screen.findByText(old.title);
    await screen.findByText("利用履歴");
    (pending === "auth" ? getCurrentSession : getSmsVerificationStatus).mockImplementationOnce(() =>
      new Promise((_, reject) => { release = () => reject(rejected(401)); }));
    fireEvent(document, new Event("visibilitychange"));
    await waitFor(() => expect(release).toBeDefined());
    expect(screen.queryByRole("list")).toBeNull();
    getCurrentSession.mockResolvedValue({ data: second });
    fireEvent(window, new PopStateEvent("popstate"));
    await screen.findByText("新会員の鉱山");
    await act(async () => release());
    expect(screen.getByText("新会員の鉱山")).toBeInTheDocument();
    expect(listGameDraws).toHaveBeenCalledTimes(2);

    navigation.pathname = "/mypage";
    view.rerender(<SessionProvider client={auth}><MemberRouteAccess>別画面</MemberRouteAccess></SessionProvider>);
    expect(screen.getByText("別画面")).toBeInTheDocument();
    getCurrentSession.mockClear();
    fireEvent(window, new PopStateEvent("popstate"));
    fireEvent(document, new Event("visibilitychange"));
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    expect(getCurrentSession).not.toHaveBeenCalled();
  });

  it.each(["success", "expired", "logout"])("discards previous continuations on restore (%s)", async outcome => {
    let release!: () => void;
    const listGameDraws = vi.fn().mockResolvedValueOnce(page).mockImplementationOnce(() =>
      new Promise((resolve, reject) => { release = () => outcome === "expired" ? reject(rejected(401)) : resolve(page); }))
      .mockResolvedValue({ data: game.history, metadata });
    const getCurrentSession = vi.fn().mockResolvedValue({ data: session });
    renderHistory(drawClient({ listGameDraws }), authClient({ getCurrentSession }), true);
    fireEvent.click(await screen.findByText("ゲーム履歴をさらに表示"));
    await waitFor(() => expect(listGameDraws).toHaveBeenCalledTimes(2));
    getCurrentSession.mockResolvedValue({ data: outcome === "logout" ? PUBLIC_AUTH_FIXTURE.anonymous_session : second });
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    const label = outcome === "logout" ? "ログインしてください" : "ゲームオリパ履歴";
    await screen.findByText(label);
    await act(async () => release());
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText("旧会員の鉱山")).toBeNull();
    if (outcome !== "logout") expect(listGameDraws).toHaveBeenLastCalledWith({ limit: 10 });
  });
});
