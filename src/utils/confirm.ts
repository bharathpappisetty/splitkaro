import { Dialog } from 'quasar';

export interface ConfirmOptions {
  title: string;
  message: string;
  okLabel: string;
}

/** Resolves true when the user confirms, false when they cancel or dismiss. */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    Dialog.create({
      title: options.title,
      message: options.message,
      persistent: true,
      ok: { label: options.okLabel, unelevated: true, noCaps: true, color: 'primary' },
      cancel: { label: 'Cancel', flat: true, noCaps: true },
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false));
  });
}
