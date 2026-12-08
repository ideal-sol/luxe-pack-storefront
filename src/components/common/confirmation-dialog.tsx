"use client";

import { useId, type ReactNode } from "react";

interface ConfirmationDialogProps {
  readonly cancelLabel?: string;
  readonly confirmDisabled?: boolean;
  readonly confirmLabel?: string;
  readonly description: ReactNode;
  /** ボタンの下に置く補足（リンクなど）。 */
  readonly footer?: ReactNode;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly open: boolean;
  /** 見出し。hideTitle のときは画面に出さず、読み上げ用の名前としてだけ使う。 */
  readonly title: string;
  readonly hideTitle?: boolean;
}

export function ConfirmationDialog({
  cancelLabel = "キャンセル",
  confirmDisabled = false,
  confirmLabel = "確認する",
  description,
  footer,
  hideTitle = false,
  onCancel,
  onConfirm,
  open,
  title,
}: ConfirmationDialogProps) {
  const titleId = useId();
  if (!open) return null;

  return (
    <div className="dialog-backdrop" role="presentation">
      <section aria-labelledby={titleId} aria-modal="true" className={hideTitle ? "dialog-card dialog-card--plain" : "dialog-card"} role="dialog">
        <h2 className={hideTitle ? "visually-hidden" : undefined} id={titleId}>{title}</h2>
        <p className="dialog-card__description">{description}</p>
        <div className="dialog-card__actions">
          <button className="button button--ghost" onClick={onCancel} type="button">
            {cancelLabel}
          </button>
          <button className="button button--dark" disabled={confirmDisabled} onClick={onConfirm} type="button">
            {confirmLabel}
          </button>
        </div>
        {footer ? <div className="dialog-card__footer">{footer}</div> : null}
      </section>
    </div>
  );
}
