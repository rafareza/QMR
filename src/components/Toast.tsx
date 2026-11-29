"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
type ToastVariant = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
  duration: number;
}

interface ToastContextValue {
  toast: {
    success: (message: string, duration?: number) => void;
    error: (message: string, duration?: number) => void;
    warning: (message: string, duration?: number) => void;
    info: (message: string, duration?: number) => void;
  };
}

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */
const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/*  Styling helpers                                                    */
/* ------------------------------------------------------------------ */
const variantStyles: Record<
  ToastVariant,
  { bg: string; border: string; text: string; icon: string }
> = {
  success: {
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    text: "text-emerald-900",
    icon: "✓",
  },
  error: {
    bg: "bg-red-50",
    border: "border-red-300",
    text: "text-red-900",
    icon: "✕",
  },
  warning: {
    bg: "bg-amber-50",
    border: "border-amber-300",
    text: "text-amber-900",
    icon: "⚠",
  },
  info: {
    bg: "bg-blue-50",
    border: "border-blue-300",
    text: "text-blue-900",
    icon: "ℹ",
  },
};

const iconBg: Record<ToastVariant, string> = {
  success: "bg-emerald-200 text-emerald-700",
  error: "bg-red-200 text-red-700",
  warning: "bg-amber-200 text-amber-700",
  info: "bg-blue-200 text-blue-700",
};

/* ------------------------------------------------------------------ */
/*  Single Toast                                                       */
/* ------------------------------------------------------------------ */
function ToastEntry({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // trigger entrance animation
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onDismiss(item.id), 300); // wait for exit animation
    }, item.duration);
    return () => clearTimeout(timer);
  }, [item.duration, item.id, onDismiss]);

  const s = variantStyles[item.variant];

  return (
    <div
      role="alert"
      className={`
        pointer-events-auto flex items-start gap-2.5 rounded-lg border px-4 py-3 shadow-lg backdrop-blur-sm
        transition-all duration-300 ease-out
        ${s.bg} ${s.border} ${s.text}
        ${visible ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0"}
      `}
      style={{ minWidth: 280, maxWidth: 420 }}
    >
      {/* icon */}
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${iconBg[item.variant]}`}
      >
        {s.icon}
      </span>

      {/* message */}
      <span className="flex-1 text-xs font-medium leading-relaxed">
        {item.message}
      </span>

      {/* close button */}
      <button
        type="button"
        onClick={() => {
          setVisible(false);
          setTimeout(() => onDismiss(item.id), 300);
        }}
        className="shrink-0 text-xs font-bold opacity-60 hover:opacity-100 transition-opacity"
        aria-label="Tutup"
      >
        ✕
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */
let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const add = useCallback(
    (variant: ToastVariant, message: string, duration = 4000) => {
      const id = `toast-${++counter}-${Date.now()}`;
      setToasts((prev) => [...prev, { id, variant, message, duration }]);
    },
    [],
  );

  const toast = {
    success: (msg: string, dur?: number) => add("success", msg, dur),
    error: (msg: string, dur?: number) => add("error", msg, dur),
    warning: (msg: string, dur?: number) => add("warning", msg, dur),
    info: (msg: string, dur?: number) => add("info", msg, dur),
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}

      {/* Toast container — fixed bottom-right */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[9999] flex flex-col-reverse gap-2"
      >
        {toasts.map((t) => (
          <ToastEntry key={t.id} item={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
