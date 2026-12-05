// Tauri dialog 2.7.2 replaces window.confirm with an async shim that
// invokes the removed plugin:dialog|confirm command. Never use that shim
// in the desktop app: use the supported guest API and await an explicit yes.
import { confirm as nativeConfirm } from "@tauri-apps/plugin-dialog";

type Confirm = (message: string) => boolean | Promise<boolean>;
export async function askConfirmation(message: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if ("__TAURI_INTERNALS__" in window) {
    return (await nativeConfirm(message, { title: "Smitty's ATLAS", kind: "warning" })) === true;
  }
  return (await window.confirm(message)) === true;
}

/** Never run a destructive action on a pending, false or rejected response.
 * Errors are reported inline by callers, not left as unhandled rejections. */
export async function confirmAction(
  message: string | null,
  action: () => void | Promise<void>,
  onError: (message: string) => void,
  ask: Confirm = askConfirmation,
): Promise<void> {
  try {
    if (message !== null && (await ask(message)) !== true) return;
    await action();
  } catch (cause) {
    onError("Action could not be completed: " + (cause instanceof Error ? cause.message : String(cause)));
  }
}
