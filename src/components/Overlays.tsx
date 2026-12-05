import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, RotateCcw, X, XCircle } from 'lucide-react';
import { UserRole } from '../types/vibely';
import { useVibely } from '../lib/store';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  tone = 'danger',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1614]/75 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 text-[var(--v-text)]">
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              tone === 'danger'
                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                : 'bg-[var(--v-raised)] text-[var(--v-accent)]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex-1">
            <h2 id="confirm-dialog-title" className="font-display text-lg font-bold">
              {title}
            </h2>
            <p className="text-sm text-[var(--v-muted)] mt-1.5 leading-relaxed">{description}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-[var(--v-hairline)] text-sm font-semibold text-[var(--v-text)] hover:bg-[var(--v-raised)] transition-colors min-h-[44px] cursor-pointer"
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors min-h-[44px] cursor-pointer ${
              tone === 'danger'
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-[var(--v-primary)] text-[var(--v-primary-ink)] hover:bg-[var(--v-primary-hover)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useVibely();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-20 right-4 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'ok' ? CheckCircle2 : toast.type === 'bad' ? XCircle : Info;
        const style =
          toast.type === 'ok'
            ? 'bg-[#0D1614] border-[#34D399]/50 text-[#34D399]'
            : toast.type === 'bad'
            ? 'bg-[#3A1517] border-[#F87171]/50 text-[#FCA5A5]'
            : 'bg-[#1F2522] border-[#FBBF24]/50 text-[#FDE68A]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-2xl border px-4 py-3 flex items-start gap-3 backdrop-blur-md ${style}`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#F7F5F0]">{toast.title}</p>
              {toast.detail && <p className="text-xs text-[#DCE4E0] mt-0.5">{toast.detail}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss message"
              className="text-[#DCE4E0] hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

interface DevRoleBarProps {
  onNavigate: (path: string) => void;
  isStaffShell: boolean;
}

const ROLE_OPTIONS: { role: UserRole; label: string }[] = [
  { role: 'customer', label: 'Customer' },
  { role: 'organizer', label: 'Organizer' },
  { role: 'inspector', label: 'Inspector' },
  { role: 'administrator', label: 'Administrator' },
];

export const DevRoleBar: React.FC<DevRoleBarProps> = ({ onNavigate, isStaffShell }) => {
  const { currentUser, switchDevRole, resetDemoData } = useVibely();

  return (
    <div className="bg-[#0D1614] border-t border-[#1F352E] text-[#B9C7C2] px-4 py-2.5 text-xs no-print">
      <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#F7F5F0] whitespace-nowrap">
            Role:
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {ROLE_OPTIONS.map((item) => {
              const active = currentUser?.role === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => {
                    void switchDevRole(item.role).then(() => {
                      if (item.role === 'customer' && isStaffShell) {
                        onNavigate('/');
                      } else if (item.role === 'inspector' && isStaffShell) {
                        onNavigate('/staff/check-in');
                      }
                    });
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#34D399] text-[#0D1614]'
                      : 'bg-[#14221E] text-[#B9C7C2] hover:text-[#F7F5F0] border border-[#1F352E]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {currentUser && (
            <span className="hidden sm:inline text-[#B9C7C2]">
              <strong className="text-[#F7F5F0]">{currentUser.email}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {currentUser && currentUser.role !== 'customer' && !isStaffShell && (
            <button
              type="button"
              onClick={() =>
                onNavigate(currentUser.role === 'inspector' ? '/staff/check-in' : '/staff')
              }
              className="px-3 py-1 rounded-lg bg-[#0A5C46] text-white font-bold hover:bg-[#074635] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Staff Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => void resetDemoData()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#1F352E] text-[#B9C7C2] hover:text-[#F7F5F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Reset seed data
          </button>
        </div>
      </div>
    </div>
  );
};
