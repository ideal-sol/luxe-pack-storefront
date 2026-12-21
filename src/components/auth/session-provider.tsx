"use client";

import { deferProviderDocumentForLogout } from "@/components/payment/provider-document";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isAuthProblemError } from "@oripa/storefront-client";
import { SESSION_ACCESS_REJECTED } from "@/lib/platform/browser-client";
import {
  createBrowserAuthClient,
  PlatformConfigurationError,
  type AuthClientAdapter,
  type AuthSession,
  type EmailChangeCompleteRequest,
  type EmailChangeCompleted,
  type EmailChangePending,
  type EmailChangeRequest,
  type LoginRequest,
  type PendingRegistration,
  type PasswordChangeRequest,
  type PasswordChanged,
  type PasswordReauthenticationRequest,
  type PasswordResetAccepted,
  type PasswordResetCompleted,
  type PasswordResetConfirmRequest,
  type PasswordResetRequest,
  type RegistrationRequest,
  type PreRegistrationRequest,
  type PreRegistrationCampaign,
  type PreRegistrationBonus,
  type SmsVerificationAccepted,
  type SmsVerificationConfirmRequest,
  type SmsVerificationSendRequest,
  type SmsVerificationStatus,
  type UserReauthentication,
  type VerificationResendRequest,
} from "@/lib/platform";

export type SessionState =
  | { readonly status: "loading" }
  | { readonly status: "authenticated"; readonly session: AuthSession; readonly sequence: number }
  | { readonly status: "unauthenticated"; readonly session: AuthSession }
  | { readonly status: "configuration-unavailable" }
  | { readonly status: "session-expired" }
  | { readonly status: "error" };

export type SmsAccessState = "loading" | "verified" | "unverified" | "error";

function sessionFailure(error: unknown): SessionState {
  return isAuthProblemError(error, "SESSION_EXPIRED") || isAuthProblemError(error, "AUTHENTICATION_REQUIRED")
    ? { status: "session-expired" } : { status: "error" };
}

function sessionState(data: AuthSession, sequence: number): SessionState {
  return data.authenticated && data.user
    ? { status: "authenticated", session: data, sequence }
    : { status: "unauthenticated", session: data };
}

interface SessionContextValue {
  readonly preRegister: (input: PreRegistrationRequest) => Promise<PendingRegistration>;
  readonly getPreRegistrationCampaign: () => Promise<PreRegistrationCampaign>;
  readonly getPreRegistrationBonus: () => Promise<PreRegistrationBonus>;
  readonly smsAccess: SmsAccessState;
  readonly changePassword: (input: PasswordChangeRequest) => Promise<PasswordChanged>;
  readonly completeEmailChange: (input: EmailChangeCompleteRequest) => Promise<EmailChangeCompleted>;
  readonly completeEmailVerification: (input: { readonly user_id: string; readonly hash: string }) => Promise<void>;
  readonly confirmPasswordReset: (input: PasswordResetConfirmRequest) => Promise<PasswordResetCompleted>;
  readonly createEmailChangeRequest: (input: EmailChangeRequest) => Promise<EmailChangePending>;
  readonly getSmsVerificationStatus: () => Promise<SmsVerificationStatus>;
  readonly login: (input: LoginRequest) => Promise<void>;
  readonly logout: () => Promise<void>;
  readonly isCurrentMember: () => boolean;
  readonly confirmMember: (active: () => boolean) => Promise<boolean>;
  readonly refreshSession: () => Promise<void>;
  readonly register: (input: RegistrationRequest) => Promise<PendingRegistration>;
  readonly reauthenticatePassword: (input: PasswordReauthenticationRequest) => Promise<UserReauthentication>;
  readonly requestPasswordReset: (input: PasswordResetRequest) => Promise<PasswordResetAccepted>;
  readonly resendEmailVerification: (input: VerificationResendRequest) => Promise<void>;
  readonly resendSmsVerification: () => Promise<SmsVerificationAccepted>;
  readonly sendSmsVerification: (input: SmsVerificationSendRequest) => Promise<SmsVerificationAccepted>;
  readonly state: SessionState;
  readonly verifySmsCode: (input: SmsVerificationConfirmRequest) => Promise<SmsVerificationStatus>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function resolveClient(injected: AuthClientAdapter | null | undefined) {
  if (injected !== undefined) return injected;
  return createBrowserAuthClient(undefined, { managedSessionReads: true });
}

export function SessionProvider({
  children,
  client: injectedClient,
}: {
  readonly children: React.ReactNode;
  readonly client?: AuthClientAdapter | null;
}) {
  const [client, setClient] = useState<AuthClientAdapter | null>(() => {
    try {
      return resolveClient(injectedClient);
    } catch (error) {
      if (error instanceof PlatformConfigurationError) return null;
      throw error;
    }
  });
  const [state, setState] = useState<SessionState>(
    client ? { status: "loading" } : { status: "configuration-unavailable" },
  );
  const refreshSequence = useRef(0);
  const [smsRead, setSmsRead] = useState<{ readonly sequence: number; readonly access: SmsAccessState } | null>(null);
  const smsRequest = useRef<{ readonly sequence: number; readonly promise: Promise<SmsVerificationStatus> } | null>(null);

  const requireClient = useCallback(() => {
    if (!client) throw new PlatformConfigurationError();
    return client;
  }, [client]);

  const getSmsVerificationStatus = useCallback(() => {
    const sequence = refreshSequence.current;
    if (smsRequest.current?.sequence === sequence) return smsRequest.current.promise;
    const promise = Promise.resolve().then(() => requireClient().getSmsVerificationStatus())
      .then(({ data }) => {
        if (sequence === refreshSequence.current) {
          setSmsRead({ sequence, access: data.verified ? "verified" : "unverified" });
        }
        return data;
      })
      .catch((error: unknown) => {
        if (sequence === refreshSequence.current) {
          setSmsRead({ sequence, access: isAuthProblemError(error, "SMS_VERIFICATION_REQUIRED") ? "unverified" : "error" });
          if (isAuthProblemError(error, "SESSION_EXPIRED") || isAuthProblemError(error, "AUTHENTICATION_REQUIRED")) {
            refreshSequence.current += 1;
            setState({ status: "session-expired" });
          }
        }
        throw error;
      })
      .finally(() => {
        if (smsRequest.current?.promise === promise) smsRequest.current = null;
      });
    smsRequest.current = { sequence, promise };
    return promise;
  }, [requireClient]);

  useEffect(() => {
    if (state.status === "authenticated") void getSmsVerificationStatus().catch(() => undefined);
  }, [getSmsVerificationStatus, state]);

  const smsAccess: SmsAccessState = state.status === "authenticated" && smsRead ? smsRead.access : "loading";

  useEffect(() => {
    const rejected = (event: Event) => {
      const sequence = ++refreshSequence.current;
      if ((event as CustomEvent<unknown>).detail === "SMS_VERIFICATION_REQUIRED") {
        setSmsRead({ sequence, access: "unverified" });
      } else {
        if ((event as CustomEvent<unknown>).detail === "ACCOUNT_CLOSED") {
          // Discard the old browser transport's cached CSRF initialization.
          setSmsRead(null);
          smsRequest.current = null;
          setClient(resolveClient(injectedClient));
        }
        setState({ status: "session-expired" });
      }
    };
    window.addEventListener(SESSION_ACCESS_REJECTED, rejected);
    return () => window.removeEventListener(SESSION_ACCESS_REJECTED, rejected);
  }, [injectedClient]);

  const refreshSession = useCallback(async () => {
    if (!client) {
      setState({ status: "configuration-unavailable" });
      return;
    }
    const sequence = ++refreshSequence.current;
    setSmsRead(null);
    setState({ status: "loading" });
    try {
      const { data } = await client.getCurrentSession();
      if (sequence !== refreshSequence.current) return;
      setState(sessionState(data, sequence));
    } catch (error) {
      if (sequence !== refreshSequence.current) return;
      setState(sessionFailure(error));
    }
  }, [client]);

  useEffect(() => {
    if (!client) return;
    const sequence = ++refreshSequence.current;
    void client.getCurrentSession()
      .then(({ data }) => {
        if (sequence === refreshSequence.current) setState(sessionState(data, sequence));
      })
      .catch((error: unknown) => {
        if (sequence !== refreshSequence.current) return;
        setState(sessionFailure(error));
      });
  }, [client]);

  const isCurrentMember = useCallback(() =>
    state.status === "authenticated" && state.sequence === refreshSequence.current, [state]);

  // A read can outlive its page or its authentication. A different member must
  // pass the SMS gate afresh before either history may start over.
  const confirmMember = useCallback(async (active: () => boolean) => {
    if (state.status !== "authenticated" || !isCurrentMember() || !active()) return false;
    try {
      const { data } = await requireClient().getCurrentSession();
      if (!isCurrentMember() || !active()) return false;
      if (data.authenticated && data.user && data.user.id === state.session.user?.id) return true;
      setSmsRead(null);
      setState(sessionState(data, ++refreshSequence.current));
    } catch (error) {
      if (!isCurrentMember() || !active()) return false;
      refreshSequence.current += 1;
      setSmsRead(null);
      setState(sessionFailure(error));
    }
    return false;
  }, [isCurrentMember, requireClient, state]);

  const getPreRegistrationCampaign = useCallback(async () => {
    const { data } = await requireClient().getPreRegistrationCampaign();
    if (!data.data || !["not_started", "accepting", "closed"].includes(data.data.status)) throw new TypeError("Invalid campaign response");
    return data.data;
  }, [requireClient]);

  const getPreRegistrationBonus = useCallback(async () => {
    const { data } = await requireClient().getPreRegistrationBonus();
    if (!data.data || !["not_applicant", "email_pending", "sms_pending", "pre_registered", "awaiting_activation", "activated", "not_eligible"].includes(data.data.status)) throw new TypeError("Invalid bonus response");
    return data.data;
  }, [requireClient]);

  const value = useMemo<SessionContextValue>(() => ({
    async preRegister(input) {
      const { data } = await requireClient().preRegister(input);
      await refreshSession();
      return data;
    },
    getPreRegistrationCampaign,
    getPreRegistrationBonus,
    async changePassword(input) {
      const { data } = await requireClient().changeUserPassword(input, {});
      await refreshSession();
      return data;
    },
    async completeEmailChange(input) {
      const { data } = await requireClient().completeEmailChange(input, {});
      if (data.authenticated) {
        await refreshSession();
      } else {
        refreshSequence.current += 1;
        setState({
          status: "unauthenticated",
          session: { authenticated: false, user: null },
        });
      }
      return data;
    },
    async completeEmailVerification(input) {
      await requireClient().completeEmailVerification(input);
      await refreshSession();
    },
    async confirmPasswordReset(input) {
      const { data } = await requireClient().confirmPasswordReset(input, {});
      refreshSequence.current += 1;
      setSmsRead(null);
      setState(sessionState({ authenticated: data.authenticated, user: data.user }, refreshSequence.current));
      return data;
    },
    async createEmailChangeRequest(input) {
      const { data } = await requireClient().createEmailChangeRequest(input, {});
      return data;
    },
    getSmsVerificationStatus,
    async login(input) {
      await requireClient().login(input);
      await refreshSession();
    },
    async logout() {
      const finishProviderDocument = deferProviderDocumentForLogout();
      refreshSequence.current += 1;
      setState({ status: "loading" });
      try {
        await requireClient().logout();
      } catch (error) {
        setState({ status: "error" });
        throw error;
      } finally {
        finishProviderDocument();
      }
      refreshSequence.current += 1;
      setState({
        status: "unauthenticated",
        session: { authenticated: false, user: null },
      });
    },
    isCurrentMember,
    confirmMember,
    refreshSession,
    async register(input) {
      const { data } = await requireClient().register(input);
      await refreshSession();
      return data;
    },
    async reauthenticatePassword(input) {
      const { data } = await requireClient().reauthenticateUserPassword(input, {});
      return data;
    },
    async requestPasswordReset(input) {
      const { data } = await requireClient().requestPasswordReset(input, {});
      return data;
    },
    async resendEmailVerification(input) {
      await requireClient().resendEmailVerification(input);
    },
    async resendSmsVerification() {
      const { data } = await requireClient().resendSmsVerification({});
      return data;
    },
    async sendSmsVerification(input) {
      const { data } = await requireClient().sendSmsVerification(input, {});
      return data;
    },
    state,
    smsAccess,
    async verifySmsCode(input) {
      const { data } = await requireClient().verifySmsCode(input, {});
      await refreshSession();
      return data;
    },
  }), [confirmMember, isCurrentMember, getPreRegistrationBonus, getPreRegistrationCampaign, getSmsVerificationStatus, refreshSession, requireClient, smsAccess, state]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used within SessionProvider");
  return context;
}
