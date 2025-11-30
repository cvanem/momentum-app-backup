"use client";
import React, { useEffect } from "react";

export const Toast = ({
  message,
  type = "info",
  onClose,
}: {
  message?: string | null;
  type?: "info" | "error" | "success";
  onClose?: () => void;
}) => {
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => onClose && onClose(), 4000);
    return () => clearTimeout(id);
  }, [message, onClose]);

  if (!message) return null;

  const base = "fixed right-4 bottom-6 z-50 max-w-sm w-full rounded-md px-4 py-3 shadow-lg";
  const variants: Record<string, string> = {
    info: "bg-slate-900 text-white",
    success: "bg-emerald-600 text-white",
    error: "bg-red-600 text-white",
  };

  return (
    <div aria-live="polite" className={base + " " + (variants[type] || variants.info)}>
      <div className="text-sm">{message}</div>
    </div>
  );
};

export default Toast;
