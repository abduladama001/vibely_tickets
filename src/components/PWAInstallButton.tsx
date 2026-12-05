import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../lib/pwa';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact' | 'dark';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'default',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    const baseStyle =
      variant === 'dark'
        ? 'w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#14221E] border border-[#1F352E] text-xs font-bold text-[#6EE7B7] hover:border-[#34D399] transition-colors min-h-[40px] cursor-pointer'
        : variant === 'compact'
        ? 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-surface)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-primary)] transition-colors min-h-[38px] whitespace-nowrap cursor-pointer'
        : 'inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-surface)] text-xs font-bold text-[var(--v-text)] hover:border-[var(--v-primary)] transition-colors min-h-[40px] whitespace-nowrap cursor-pointer';

    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`${baseStyle} ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-[#0A5C46] shrink-0" aria-hidden="true" />
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    const iosStyle =
      variant === 'dark'
        ? 'w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#14221E] border border-[#1F352E] text-xs font-bold text-[#6EE7B7] hover:border-[#34D399] transition-colors min-h-[40px] cursor-pointer'
        : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-surface)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-primary)] transition-colors min-h-[38px] whitespace-nowrap cursor-pointer';

    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`${iosStyle} ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#0A5C46] shrink-0" aria-hidden="true" />
          <span>Install app</span>
        </button>

        {showIOSGuide && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0D1614]/70 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-[22px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 text-[var(--v-text)] shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="ios-install-title" className="font-display text-lg font-bold">
                    Install Vibely on iPhone / iPad
                  </h3>
                  <p className="text-xs text-[var(--v-muted)] mt-1">
                    Keep your passes and event lineup ready even with low signal at venues.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="p-1.5 rounded-lg text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm space-y-2 text-[var(--v-text)] bg-[var(--v-bg)] p-4 rounded-xl border border-[var(--v-hairline)]">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#0A5C46]">1.</span>
                  <span>
                    Tap <Share className="w-3.5 h-3.5 inline text-[#0A5C46] mx-0.5" aria-hidden="true" />{' '}
                    <strong>Share</strong> in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#0A5C46]">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold min-h-[42px] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
