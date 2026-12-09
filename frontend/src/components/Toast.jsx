import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useState } from "react";

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = (id) => setToasts((t) => t.filter((x) => x.id !== id));
  const toast = useCallback((text, kind = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => dismiss(id), 4200);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 left-1/2 z-[90] flex w-[min(420px,calc(100%-24px))] -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="flex items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-lift"
            >
              {t.kind === "error" ? <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-marigold" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#7fd3a0]" />}
              <p className="flex-1">{t.text}</p>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss"><X className="h-4 w-4 opacity-70" /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
