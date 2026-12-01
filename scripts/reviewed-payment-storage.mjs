import { createHash } from "node:crypto";

// Source-reviewed opaque Payment correlation and its two synthetic tests.
// Any byte change requires renewed review; this grants no directory exemption.
const reviewed = new Map([
  ["src/components/payment/payment-attempt.ts", "18df99153ac02c89b07ae8b77ad8faae59cd7935f2cef54903f2d77df1685d44"],
  ["src/test/payment-provider-actions.test.ts", "b07a0873695f60b006c7ae570d9d8b863b0885caf9605aa753024aeec39c1639"],
  ["src/test/payment-provider-ui.test.tsx", "fa6dcd48e2f6c3ae59e4589cab1ed864dd4c625acecb9f586ed653f770140d2e"],
]);

export function reviewedPaymentStorage(file, content) {
  const expected = reviewed.get(file);
  return expected === undefined ? null : createHash("sha256").update(content).digest("hex") === expected;
}
