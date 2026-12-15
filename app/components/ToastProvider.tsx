"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info";

interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((message: string, type: ToastType = "info") => {
    setToasts((prev) => {
      // Prevent stacking duplicate identical toasts
      if (prev.some((t) => t.message === message && t.type === type)) {
        return prev;
      }
      const id = Math.random().toString(36).substring(2, 9);
      setTimeout(() => {
        setToasts((current) => current.filter((t) => t.id !== id));
      }, 5000); // 5 seconds
      return [...prev, { id, type, message }];
    });
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toastMethods = {
    toast: addToast,
    success: (msg: string) => addToast(msg, "success"),
    error: (msg: string) => addToast(msg, "error"),
    warning: (msg: string) => addToast(msg, "warning"),
    info: (msg: string) => addToast(msg, "info"),
  };

  const getIcon = (type: ToastType) => {
    switch (type) {
      case "success": return <CheckCircle2 className="text-emerald-500 w-5 h-5" />;
      case "error": return <XCircle className="text-red-500 w-5 h-5" />;
      case "warning": return <AlertTriangle className="text-amber-500 w-5 h-5" />;
      case "info": return <Info className="text-blue-500 w-5 h-5" />;
    }
  };

  return (
    <ToastContext.Provider value={toastMethods}>
      {children}
      <div className="fixed top-20 right-4 sm:right-6 z-[200] flex flex-col gap-3 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className="animate-in slide-in-from-right-8 fade-in duration-300 pointer-events-auto">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200/60 p-4 flex gap-3 min-w-[280px] max-w-sm items-start">
              <div className="shrink-0 mt-0.5">{getIcon(t.type)}</div>
              <div className="flex-1 min-w-0">
                <h4 className="text-slate-900 font-bold text-sm capitalize">{t.type}</h4>
                <p className="text-slate-600 text-sm mt-0.5 leading-snug whitespace-pre-line">{t.message}</p>
              </div>
              <button className="text-slate-400 hover:text-slate-600 shrink-0" onClick={() => removeToast(t.id)}>
                <X size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
