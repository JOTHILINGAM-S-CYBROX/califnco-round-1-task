'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type AdminToastType = 'success' | 'error' | 'info';

export interface AdminToastItem {
  id: string;
  type: AdminToastType;
  title: string;
  message?: string;
}

interface ToastStackProps {
  toasts: AdminToastItem[];
  onDismiss: (id: string) => void;
}

export default function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[80] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        const accentBar = isError
          ? 'bg-[#B85C5C]'
          : isSuccess
            ? 'bg-[#668B83]'
            : 'bg-[#C1A66B]';
        const iconBg = isError
          ? 'bg-[#F7E8E8] text-[#9B4242]'
          : isSuccess
            ? 'bg-[#E3ECE9] text-[#53746D]'
            : 'bg-[#F5EFE0] text-[#8C7440]';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-center bg-white border border-[#DCDFD7] rounded-xl shadow-dropdown overflow-hidden transition-all"
          >
            <div className={`w-1 self-stretch ${accentBar}`} />
            <div className="flex items-center gap-3 px-3.5 py-3 flex-1 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}
              >
                {isError ? (
                  <AlertCircle className="w-4 h-4" />
                ) : isSuccess ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Info className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#1F2724] truncate">{toast.title}</p>
                {toast.message && (
                  <p className="text-[11px] font-medium text-[#56635E] truncate mt-0.5">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-[#7C8882] hover:text-[#1F2724] hover:bg-[#F4F5F0] cursor-pointer transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
