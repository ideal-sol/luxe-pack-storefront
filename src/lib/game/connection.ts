import { SESSION_ACCESS_REJECTED } from "../platform/browser-client";
import { GameFailure, requestGame } from "../platform/game-client";
import {
  correlation, diagnose, failure, gameOrigin, pair, receive, requireValid, sessionData, snapshot, translate, validateDetail,
  type Balance, type Detail, type Request, type Session, type Snapshot,
} from "./protocol";

export type View = {
  status: "loading" | "guest" | "active" | "checking" | "failed" | "missing" | "unsupported";
  current: Snapshot | null;
  detail: Detail | null;
  cover: Pick<Detail, "title" | "thumbnail"> | null;
  ended: boolean;
  sms: boolean;
};

export function acceptsLineup(view: View, requested: Snapshot) {
  return !view.ended && view.detail !== null && view.current?.stateVersion === requested.stateVersion &&
    view.current.publicState === requested.publicState && view.detail.publicState === requested.publicState &&
    view.current.publicationRevisionId === requested.publicationRevisionId &&
    view.detail.stateVersion === requested.stateVersion && view.detail.publicationRevisionId === requested.publicationRevisionId;
}

type Side = "detail" | "session";
type Frame = {
  node: HTMLIFrameElement;
  origin: string;
  version: string;
  member: string | undefined;
  versions: number[];
  ready: boolean;
  compatible: boolean;
};
type Authentication = { member: string; refresh: () => void };
export type Surface = {
  frame?: Frame;
  // Only used to verify the first session after a suspected member change.
  previous?: { member: string; player: string };
  candidate?: string;
  reconfirming?: boolean;
};
export const initial: View = { status: "loading", current: null, detail: null, cover: null, ended: false, sms: false };
const retryDelays = [10, 20, 40, 40, 40];

// One instance owns one parent and one authentication generation. Only the
// iframe element and pinned game version survive a direct member switch.
export class GameConnection {
  private readonly life = new AbortController();
  private view = initial;
  private session: Session | null = null;
  private detail: Detail | null = null;
  private balance: Balance | null = null;
  private player = "";
  private manualSession = false;
  private recheckOnRetry = false;
  private rejectedThrough = 0;
  private initialized = false;
  private reopen = false;
  private needsInit = true;
  private floor = 0;
  private clock = 0;
  private accepted = { detail: 0, session: 0 };
  private pending = { detail: 0, session: 0 };
  private failed = new Set<Side>();
  private conflicts = 0;
  private retries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private boot: ReturnType<typeof setTimeout> | undefined;
  private readonly invalid = new Set<string>();
  private readonly queries = new Map<string, symbol>();

  constructor(
    private readonly id: string, private readonly member: boolean,
    private readonly mount: HTMLElement, private readonly surface: Surface,
    private readonly publish: (view: View) => void,
    private readonly auth?: Authentication,
  ) {}

  start() {
    if (!this.member) this.removeFrame();
    else if (this.surface.frame) this.surface.frame.node.hidden = true;
    // Strict Mode can tear down a provisional mount before its first read.
    queueMicrotask(() => {
      if (this.life.signal.aborted) return;
      this.update(initial);
      const f = this.surface.frame;
      if (f) {
        // Do not start a document for an unverified member. A provisional
        // navigation can otherwise deliver its ready to the next generation.
        this.reopen = !f.ready || Boolean(this.auth && f.member !== this.auth.member);
        if (this.reopen) f.ready = f.compatible = false;
        else this.listen();
      }
      document.addEventListener("visibilitychange", this.visible);
      this.read("detail");
      if (this.member) this.read("session");
    });
  }

  dispose() {
    this.life.abort();
    window.removeEventListener("message", this.message);
    document.removeEventListener("visibilitychange", this.visible);
    clearTimeout(this.timer);
    clearTimeout(this.boot);
    if (this.surface.frame) this.surface.frame.node.hidden = true;
  }

  private removeFrame(keepIdentity = false) {
    this.surface.frame?.node.remove();
    delete this.surface.frame;
    if (!keepIdentity) this.clearGuard();
  }

  private clearGuard() {
    delete this.surface.previous;
    delete this.surface.candidate;
    delete this.surface.reconfirming;
  }

  private stopForVerification() {
    this.dispose();
    this.recheckOnRetry = true;
    this.update({ ...initial, status: "failed" });
  }

  private recheckMember(resumingBoot = false) {
    // Hide synchronously. The session provider owns the next generation,
    // including the unauthenticated and failed authentication paths.
    if (!this.auth || (this.surface.previous && !resumingBoot)) return this.stopForVerification();
    this.dispose();
    if (resumingBoot) delete this.surface.candidate;
    if (this.player) this.surface.previous = { member: this.auth.member, player: this.player };
    this.update(initial);
    this.auth.refresh();
  }

  private update(patch: Partial<View>) {
    this.view = { ...this.view, ...patch };
    this.publish(this.view);
  }

  private expire() {
    this.dispose();
    // postMessage is asynchronous. Retire the old window immediately but
    // let its already queued login error arrive before detaching the node.
    const retired = this.surface.frame?.node;
    delete this.surface.frame;
    if (retired) setTimeout(() => retired.remove(), 100);
    this.update({ ...initial, status: "guest" });
    window.dispatchEvent(new CustomEvent(SESSION_ACCESS_REJECTED, { detail: "SESSION_EXPIRED" }));
  }

  private listen() {
    window.addEventListener("message", this.message);
    if (!this.surface.frame?.ready) {
      this.boot = setTimeout(() => {
        if (!this.surface.frame?.ready) this.update({ status: "failed" });
      }, 10000);
    }
  }

  private frame(s: Session) {
    const existing = this.surface.frame;
    if (existing) {
      if (this.reopen) {
        // A new init alone cannot clear the old score or animation. Keep
        // the pinned URL and wait for the verified member's own ready.
        this.reopen = false;
        existing.member = this.auth?.member;
        this.listen();
        existing.node.setAttribute("src", existing.node.src);
      }
      return existing;
    }
    const origin = gameOrigin();
    if (!origin) {
      this.update({ status: "failed" });
      return;
    }
    this.listen();
    const node = document.createElement("iframe");
    node.setAttribute("sandbox", "allow-scripts allow-same-origin");
    node.allow = "autoplay";
    node.title = "ゲームオリパ";
    node.src = origin + "/" + s.gamePath + "/index.html";
    node.style.cssText = "width:100%;height:720px;border:0";
    this.surface.frame = { node, origin, member: this.auth?.member, versions: s.interfaceVersions, version: s.gameVersion,
      ready: false, compatible: false };
    node.hidden = true;
    this.mount.append(node);
    return this.surface.frame;
  }

  private send(message: object) {
    const f = this.surface.frame;
    if (f?.compatible && !this.life.signal.aborted) f.node.contentWindow?.postMessage(message, f.origin);
  }

  private message = (event: MessageEvent) => {
    const start = performance.now();
    const f = this.surface.frame;
    if (!f?.node.contentWindow || event.source !== f.node.contentWindow || event.origin !== f.origin) return;
    const m = receive(event.data);
    if (!m) return diagnose("invalid message");
    if (m.type === "resize") {
      f.node.style.height = Math.min(2400, Math.max(320, m.height)) + "px";
      return;
    }
    if (m.type === "ready") {
      clearTimeout(this.boot);
      const again = f.ready;
      f.ready = true;
      if (m.version !== f.version) diagnose("different game version");
      f.compatible = f.versions.includes(1) && m.interfaceVersions.includes(1);
      if (!f.compatible) return this.update({ status: "unsupported" });
      if (this.manualSession) {
        this.session = null;
        return this.update({ status: "failed" });
      }
      if (!again) return this.present();
      if (!this.initialized && this.pending.session) return;
      // A reloaded child needs its own init, even if a detail-only retry
      // is pending. A failed session still observes the shared backoff.
      this.session = null;
      if (this.view.status === "failed") return;
      if (this.timer && this.failed.has("session")) return;
      this.read("session");
      return;
    }
    if (!this.initialized || !f.compatible) return;
    void this.handle(m, start);
  };

  private observe = (b: Balance) => {
    if (this.balance?.balanceSeq === b.balanceSeq) requireValid(this.balance.balanceCoin === b.balanceCoin);
    if (!this.balance || b.balanceSeq > this.balance.balanceSeq) this.balance = pair(b);
  };

  private async handle(r: Request, started: number, push = false) {
    if (r.type === "roundEnd") this.send({ type: "roundEndAck", ...correlation(r) });
    const token = Symbol();
    const query = r.type === "roundStatusRequest" ? JSON.stringify([r.playerKey, r.spinRequestId]) : null;
    if (query) this.queries.set(query, token);
    const active = () => !this.life.signal.aborted && (!query || this.queries.get(query) === token);
    const fingerprint = JSON.stringify(r);
    try {
      if (!push && this.invalid.has(fingerprint)) return this.send(failure(r));
      const data = await requestGame(this.id, r, this.player, this.life.signal, started);
      if (!active()) return;
      requireValid("outcome" in data && data.outcome !== "session");
      const replies = translate(r, data, this.player, this.observe);
      requireValid(performance.now() - started < 7000);
      if (r.type === "balanceRequest" && data.outcome === "error" && data.code === "PLAYER_MISMATCH") {
        return this.recheckMember();
      }
      if (push) {
        if (data.outcome === "balance") this.send({ type: "balanceUpdate", playerKey: this.player, ...pair(data) });
        return;
      }
      for (const reply of replies) this.send(reply);
      // Status recovery can report the same committed outcomes as a direct reply.
      // Read the full wallet separately, even when the ACK omits the balance.
      if (data.outcome === "spin_result" || (data.outcome === "card_action_ack" &&
          data.action === "convert" && data.roundPhase === "ended" && data.prizeStatus === "converted")) {
        document.dispatchEvent(new Event("storefront:wallet-refresh"));
      }
      if (data.outcome === "error") {
        if (data.code === "SMS_REQUIRED") this.update({ sms: true });
        if (data.code === "BET_UNAVAILABLE") this.refresh();
      }
    } catch (error) {
      if (!active()) return;
      if (error instanceof GameFailure && error.expired) {
        if (!push) this.send(failure(r, true));
        return this.expire();
      }
      if (error instanceof GameFailure && error.status === 422) {
        diagnose("request rejected");
        if (!push) {
          if (this.invalid.size >= 100) this.invalid.delete(this.invalid.values().next().value!);
          this.invalid.add(fingerprint);
        }
      }
      if (!push) this.send(failure(r));
    } finally {
      if (query && active()) this.queries.delete(query);
    }
  }

  isCurrentDetail(id: string, detail: Detail) {
    return !this.life.signal.aborted && this.id === id && this.view.detail === detail &&
      detail.stateVersion === this.floor && acceptsLineup(this.view, detail);
  }

  refreshDetail() {
    if (this.life.signal.aborted || this.manualSession || this.pending.detail || this.timer || this.retries) return;
    this.read("detail");
  }

  private visible = () => {
    if (document.visibilityState !== "visible") return;
    if (!this.member) return this.refreshDetail();
    if (!this.initialized) {
      // Neither an in-flight session nor a cached one waiting for ready
      // establishes who owns the tab after a visibility transition.
      if (this.manualSession) this.recheckOnRetry = true;
      else this.recheckMember(true);
      return;
    }
    if (this.session && this.detail && !this.view.ended && !this.conflicts) this.refreshDetail();
    this.refresh();
    void this.handle({ type: "balanceRequest", requestId: "" }, performance.now(), true);
  };

  private refresh() {
    if (this.life.signal.aborted || this.manualSession || this.view.status === "failed") return;
    if ((this.timer || this.conflicts || this.retries) &&
        (this.pending.session || this.failed.has("session") || this.session?.mode !== "recovery")) return;
    this.read("session");
  }

  // A previously observed key can disprove continuity, never establish
  // identity. Check the parent after receiving the candidate, before
  // publishing a snapshot, balance or recovery from this generation.
  private async verifyMember(member: string, candidate: Session, obsolete: () => boolean) {
    try {
      const identity = await requestGame(this.id, { type: "identity" }, "", this.life.signal);
      if (obsolete()) return;
      requireValid(identity && typeof identity === "object" && "authenticated" in identity);
      if (identity.authenticated === false) return this.expire();
      requireValid(identity.authenticated === true && identity.user?.id);
      if (identity.user.id !== member) {
        // Allow one automatic provider refresh across generations. The new
        // generation must fetch its own session, even if the switch is confirmed.
        if (this.surface.reconfirming) return this.stopForVerification();
        this.surface.reconfirming = true;
        return this.recheckMember(true);
      }
      requireValid(this.surface.candidate === candidate.playerKey);
      if (candidate.stateVersion < this.floor) return;

      // Only Platform can match the uncommitted key to the signed-in member
      // and parent. This is a fresh read, never a reply to the child.
      const proof = await requestGame(this.id, { type: "verifyPlayer" }, candidate.playerKey, this.life.signal);
      if (obsolete()) return;
      requireValid("outcome" in proof && proof.outcome === "balance" && proof.playerKey === candidate.playerKey);
      const latest = pair(proof);
      requireValid(latest.balanceSeq !== candidate.balanceSeq || latest.balanceCoin === candidate.balanceCoin);
      return latest.balanceSeq > candidate.balanceSeq ? { ...candidate, ...latest } : candidate;
    } catch (error) {
      if (obsolete()) return;
      if (error instanceof GameFailure && error.expired) throw error;
      this.stopForVerification();
    }
  }

  private async read(side: Side) {
    const order = ++this.clock;
    this.pending[side]++;
    const obsolete = () => this.life.signal.aborted || (side === "session" && order <= this.rejectedThrough);
    try {
      const data = await requestGame(this.id, { type: side }, this.player, this.life.signal);
      if (obsolete()) return;
      if (side === "session") {
        requireValid("outcome" in data && data.outcome === "session");
        const s = sessionData(data);
        if (this.player && this.player !== s.playerKey) {
          this.surface.candidate = s.playerKey;
          return this.recheckMember();
        }
        const previous = this.surface.previous;
        if (previous) {
          // The same parent/member must retain its key. A different member
          // must never inherit it. Stop for manual verification on conflict.
          if ((this.auth?.member === previous.member) !== (s.playerKey === previous.player)) {
            return this.recheckMember();
          }
        }
        if (this.auth && !this.player) {
          this.surface.candidate ??= s.playerKey;
          if (s.stateVersion >= this.floor) {
            const verified = await this.verifyMember(this.auth.member, s, obsolete);
            if (!verified || obsolete()) return;
            // accept rechecks the publication and floor after both awaits.
            return this.accept(side, verified, order);
          }
        }
        this.accept(side, s, order);
      } else {
        requireValid("title" in data);
        validateDetail(data);
        this.accept(side, data, order);
      }
    } catch (error) {
      if (obsolete() || (side === "detail" && order < this.accepted.detail)) return;
      if (error instanceof GameFailure) {
        if (side === "session" && error.expired && this.member) return this.expire();
        if (error.status === 404 && side === "detail") {
          this.dispose();
          this.removeFrame();
          this.update({ ...initial, status: "missing" });
          return;
        }
        if (error.status === 422) {
          diagnose("invalid connection request");
          if (side === "session") {
            clearTimeout(this.timer);
            this.timer = undefined;
            this.rejectedThrough = this.clock;
            this.manualSession = true;
            this.session = null;
            this.update({ status: "failed", cover: this.detail });
            return;
          }
        }
      }
      if (order > this.accepted[side]) this.failed.add(side);
    } finally {
      this.pending[side]--;
      if (!this.life.signal.aborted) this.reconcile();
    }
  }

  private accept(side: Side, data: Detail | Session, order: number) {
    const next = snapshot(data);
    const current = this.view.current;
    if (next.stateVersion < this.floor) {
      // A newer trigger can hit a stale replica even when the previous pair
      // was complete. Keep the displayed snapshot, but finish this refresh.
      if (order > this.accepted[side]) this[side] = null;
      return;
    }
    if (this.view.ended && next.publicState !== "ended" && next.stateVersion === this.floor) {
      diagnose("conflicting end state");
      this.session = this.detail = null;
      this.update({ current: null, detail: null, cover: null });
      return;
    }
    this.floor = next.stateVersion;
    const ended = next.publicState === "ended";
    if (!current || next.stateVersion > current.stateVersion) {
      this.session = this.detail = null;
      this.accepted = { detail: 0, session: 0 };
      this.update({ current: next, detail: null, cover: null, ended });
    } else if (current.publicationRevisionId !== next.publicationRevisionId || current.publicState !== next.publicState) {
      diagnose("inconsistent publication");
      this.session = this.detail = null;
      this.accepted = { detail: 0, session: 0 };
      this.update({ current: null, detail: null, cover: null, ended: this.view.ended || ended });
      return;
    }
    if ("outcome" in data) this.observe(data);
    if (order < this.accepted[side] && current?.stateVersion === next.stateVersion) return;
    this.accepted[side] = order;
    this.failed.delete(side);
    if ("outcome" in data) {
      this.player = data.playerKey;
      this.clearGuard();
      this.session = data;
      this.needsInit = true;
    } else {
      this.detail = data;
      if (this.manualSession && this.view.status === "failed") this.update({ cover: data });
    }
    this.present();
  }

  private present() {
    if (!this.member) {
      if (this.detail) this.update({ detail: this.detail, status: "guest" });
      return;
    }
    const s = this.session;
    if (!s || !this.balance || (!this.detail && s.mode !== "recovery")) return;
    if (this.view.detail !== this.detail) this.update({ detail: this.detail });
    const f = this.frame(s);
    if (!f?.compatible || (!this.initialized && document.visibilityState !== "visible")) return;
    if (this.needsInit) {
      this.player = s.playerKey;
      this.send({ type: "init", playerKey: this.player, interfaceVersion: 1, bets: s.bets, ...this.balance });
      f.node.hidden = false;
      this.initialized = true;
      this.needsInit = false;
    }
    this.update({ detail: this.detail, status: "active" });
  }

  private reconcile() {
    if (this.manualSession || this.pending.session) return;
    // A stale recovery session needs correction now, even while a detail
    // retry is sleeping or in flight. Leave its timer and retry budget intact.
    if (this.initialized && this.view.ended && !this.session && !this.failed.has("session") &&
        (this.pending.detail || this.timer) && this.conflicts < 3) {
      this.conflicts++;
      this.read("session");
      return;
    }
    if (this.pending.detail) return;
    if (this.detail && (!this.member || this.session) && !this.failed.size) {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.conflicts = this.retries = 0;
      return;
    }
    if (this.timer) return;
    if (!this.failed.size && this.conflicts < 3) {
      this.conflicts++;
      this.fill();
      return;
    }
    const delay = retryDelays[this.retries];
    if (delay === undefined || (this.failed.size && !this.surface.frame)) {
      this.manualSession = true;
      this.update({ status: "failed", cover: this.detail });
      return;
    }
    this.update({ status: "checking" });
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.retries++;
      this.fill();
    }, delay * 1000);
  }

  private fill(manual = false) {
    const needDetail = !this.detail || this.failed.has("detail");
    const needSession = this.member && (!this.session || this.failed.has("session"));
    this.failed.clear();
    if (needDetail) this.read("detail");
    if (needSession && (!this.pending.session || manual)) this.read("session");
  }

  retry() {
    if (this.view.status !== "failed") return;
    if (this.life.signal.aborted) {
      if (this.recheckOnRetry) {
        this.recheckOnRetry = false;
        delete this.surface.candidate;
        delete this.surface.reconfirming;
        this.update(initial);
        this.auth?.refresh();
      }
      return;
    }
    if (this.recheckOnRetry) return this.recheckMember(true);
    this.manualSession = false;
    this.conflicts = this.retries = 0;
    this.update({ status: "checking" });
    if (this.surface.frame && !this.surface.frame.ready && !this.reopen) {
      this.removeFrame(true);
      clearTimeout(this.boot);
    }
    if (this.detail && this.session && !this.failed.size) this.read("session");
    else this.fill(true);
  }
}
