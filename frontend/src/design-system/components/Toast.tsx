import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ToastInput = { text: string; onUndo?: () => void };
type ToastState = ToastInput & { id: number };

const ToastContext = createContext<(t: ToastInput) => void>(() => {});

const TIMEOUT_MS = 8000;

/** In a text field, Ctrl+Z undoes the typing. */
const isTextEntry = (el: Element | null) =>
  !!el && (el.matches("input, textarea, select") || (el instanceof HTMLElement && el.isContentEditable));

/** Stays while hovered or focused; Ctrl+Z / ⌘Z undoes from anywhere (WCAG 2.2.1). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const seq = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  /** Focus goes back here when the toast closes. */
  const returnTo = useRef<HTMLElement | null>(null);
  const show = useCallback((t: ToastInput) => setToast({ ...t, id: ++seq.current }), []);

  const close = useCallback(() => {
    const hadFocus = !!box.current?.contains(document.activeElement);
    setToast(null);
    setHovered(false);
    setFocused(false);
    if (hadFocus) {
      // The opener may be gone: fall back to the page heading.
      const back = returnTo.current?.isConnected
        ? returnTo.current
        : document.querySelector<HTMLElement>('main h1[tabindex="-1"]');
      back?.focus();
    }
    returnTo.current = null;
  }, []);

  const undo = useCallback(() => {
    toast?.onUndo?.();
    close();
  }, [toast, close]);

  const paused = hovered || focused;
  useEffect(() => {
    if (!toast || paused) return;
    const timer = window.setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [toast, paused]);

  useEffect(() => {
    if (!toast?.onUndo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (isTextEntry(document.activeElement)) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toast, undo]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
        {toast && (
          // Hover and focus only pause the timer: the buttons inside are the controls.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
          <div
            ref={box}
            role="status"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                returnTo.current = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
              }
              setFocused(true);
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
            }}
            className="pointer-events-auto flex items-center gap-3 rounded-md bg-inverted py-2 pr-2 pl-4 text-inverted-foreground shadow-md"
          >
            <span>{toast.text}</span>
            {toast.onUndo && (
              <button
                type="button"
                aria-keyshortcuts="Control+Z Meta+Z"
                title="Undo (Ctrl+Z or ⌘Z)"
                onClick={undo}
                className="border-0 bg-transparent px-2 py-1 font-semibold text-inverted-accent"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={close}
              className="border-0 bg-transparent px-2 py-1 text-inverted-foreground"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
