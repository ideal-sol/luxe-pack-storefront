import { advertisingRegistrationFields } from "@/lib/advertising-last-click";
import { createStorefrontIdentityClient } from "@oripa/storefront-client";
import type {
  PublicComponents,
  StorefrontIdentityClient,
  StorefrontTransport,
} from "@oripa/storefront-client";
import {
  type PlatformRuntimeConfiguration,
} from "./runtime-configuration";
import { createBrowserPlatformTransport, type BrowserClientOverrides } from "./browser-client";

type Schemas = PublicComponents["schemas"];

export type AuthSession = Schemas["UserSession"];
export type LoginRequest = Schemas["PasswordLoginRequest"];
export type RegistrationRequest = Schemas["UserRegistrationRequest"];
export type PreRegistrationRequest = Schemas["PreRegistrationRequest"];
export type PreRegistrationCampaign = Schemas["PreRegistrationCampaignResponse"]["data"];
export type PreRegistrationBonus = Schemas["PreRegistrationBonus"];
export type PendingRegistration = Schemas["PendingRegistration"];
export type VerificationResendRequest = Schemas["VerificationResendRequest"];
export type PasswordResetRequest = Schemas["PasswordResetRequest"];
export type PasswordResetAccepted = Schemas["PasswordResetAccepted"];
export type PasswordResetConfirmRequest = Schemas["PasswordResetConfirmRequest"];
export type PasswordResetCompleted = Schemas["PasswordResetCompleted"];
export type EmailChangeRequest = Schemas["EmailChangeRequest"];
export type EmailChangePending = Schemas["EmailChangePending"];
export type EmailChangeCompleteRequest = Schemas["EmailChangeCompleteRequest"] & { readonly request_id: string };
export type EmailChangeCompleted = Schemas["EmailChangeCompleted"];
export type PasswordChangeRequest = Schemas["UserPasswordChangeRequest"];
export type PasswordChanged = Schemas["UserPasswordChanged"];
export type PasswordReauthenticationRequest = Schemas["UserPasswordReauthenticationRequest"];
export type UserReauthentication = Schemas["UserReauthentication"];
export type SmsVerificationSendRequest = Schemas["SmsVerificationSendRequest"];
export type SmsVerificationConfirmRequest = Schemas["SmsVerificationConfirmRequest"];
export type SmsVerificationAccepted = Schemas["SmsVerificationAccepted"];
export type SmsVerificationStatus = Schemas["SmsVerificationStatus"];

export interface AuthClientAdapter {
  readonly preRegister: StorefrontIdentityClient["preRegister"];
  readonly getPreRegistrationCampaign: StorefrontIdentityClient["getPreRegistrationCampaign"];
  readonly getPreRegistrationBonus: StorefrontIdentityClient["getPreRegistrationBonus"];
  readonly changeUserPassword: StorefrontIdentityClient["changeUserPassword"];
  readonly completeEmailChange: StorefrontIdentityClient["completeEmailChange"];
  readonly completeEmailVerification: StorefrontIdentityClient["completeEmailVerification"];
  readonly confirmPasswordReset: StorefrontIdentityClient["confirmPasswordReset"];
  readonly createEmailChangeRequest: StorefrontIdentityClient["createEmailChangeRequest"];
  readonly getCurrentSession: StorefrontIdentityClient["getCurrentSession"];
  readonly getSmsVerificationStatus: StorefrontIdentityClient["getSmsVerificationStatus"];
  readonly login: StorefrontIdentityClient["login"];
  readonly logout: StorefrontIdentityClient["logout"];
  readonly register: StorefrontIdentityClient["register"];
  readonly reauthenticateUserPassword: StorefrontIdentityClient["reauthenticateUserPassword"];
  readonly requestPasswordReset: StorefrontIdentityClient["requestPasswordReset"];
  readonly resendEmailVerification: StorefrontIdentityClient["resendEmailVerification"];
  readonly resendSmsVerification: StorefrontIdentityClient["resendSmsVerification"];
  readonly sendSmsVerification: StorefrontIdentityClient["sendSmsVerification"];
  readonly verifySmsCode: StorefrontIdentityClient["verifySmsCode"];
}

export function createAuthClientAdapter(transport: StorefrontTransport): AuthClientAdapter {
  const identity = createStorefrontIdentityClient(transport);
  return {
    preRegister: (input, options) => identity.preRegister({ ...input, ...advertisingRegistrationFields() }, options),
    getPreRegistrationCampaign: identity.getPreRegistrationCampaign,
    getPreRegistrationBonus: identity.getPreRegistrationBonus,
    changeUserPassword: identity.changeUserPassword,
    completeEmailChange: identity.completeEmailChange,
    completeEmailVerification: identity.completeEmailVerification,
    confirmPasswordReset: identity.confirmPasswordReset,
    createEmailChangeRequest: identity.createEmailChangeRequest,
    getCurrentSession: identity.getCurrentSession,
    getSmsVerificationStatus: identity.getSmsVerificationStatus,
    login: identity.login,
    logout: identity.logout,
    register: (input, options) => identity.register({ ...input, ...advertisingRegistrationFields() }, options),
    reauthenticateUserPassword: identity.reauthenticateUserPassword,
    requestPasswordReset: identity.requestPasswordReset,
    resendEmailVerification: identity.resendEmailVerification,
    resendSmsVerification: identity.resendSmsVerification,
    sendSmsVerification: identity.sendSmsVerification,
    verifySmsCode: identity.verifySmsCode,
  };
}

export function createBrowserAuthClient(
  configuration?: PlatformRuntimeConfiguration,
  { managedSessionReads, ...overrides }: BrowserClientOverrides & { managedSessionReads?: boolean } = {},
): AuthClientAdapter {
  const client = createAuthClientAdapter(createBrowserPlatformTransport(configuration, overrides));
  if (!managedSessionReads) return client;

  // SessionProvider must check its generation before publishing an access rejection.
  // Other operations still use the normal browser transport, including CSRF handling.
  const reads = createStorefrontIdentityClient(createBrowserPlatformTransport(configuration, {
    ...overrides,
    fetch: (input, init) => (overrides.fetch ?? globalThis.fetch)(input, { ...init, cache: "no-store", redirect: "error" }),
  }));
  return { ...client, getCurrentSession: reads.getCurrentSession, getSmsVerificationStatus: reads.getSmsVerificationStatus };
}
