import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import Button from "./button.jsx";

export default function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Delete", onConfirm }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const pendingRef = useRef(false);
  const cancelRef = useRef(null);
  const previousFocus = useRef(null);
  const errorId = useId();

  function changeOpen(value) {
    if (pendingRef.current) return;
    if (!value) setError("");
    onOpenChange(value);
  }

  async function confirm(event) {
    event.preventDefault();
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError("");
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Unable to complete this action.";
      setError(message);
      toast.error(message);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={changeOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="st-dialog-overlay" />
        <AlertDialog.Content className="st-dialog-content"
          onEscapeKeyDown={event => { if (pendingRef.current) event.preventDefault(); }}
          onOpenAutoFocus={event => {
            event.preventDefault();
            previousFocus.current = document.activeElement;
            cancelRef.current?.focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            if (previousFocus.current?.isConnected) previousFocus.current.focus();
            else document.querySelector('button[aria-label="Create task"]')?.focus();
          }}>
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm st-muted">{description}</AlertDialog.Description>
          {error && <p id={errorId} role="alert" className="mt-4 text-sm st-error">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button ref={cancelRef} variant="secondary" disabled={pending}>Cancel</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant="destructive" disabled={pending} onClick={confirm} aria-describedby={error ? errorId : undefined}>
                {pending ? "Working…" : confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
