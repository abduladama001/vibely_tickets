import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface DropdownSelectProps<T extends string = string> {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  leadingIcon?: React.ReactNode;
  className?: string;
  triggerClassName?: string;
  menuAlign?: 'left' | 'right';
  compact?: boolean;
  active?: boolean;
}

interface MenuPosition {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
  openUpward: boolean;
}

export function DropdownSelect<T extends string = string>({
  id,
  label,
  ariaLabel,
  value,
  options,
  onChange,
  leadingIcon,
  className = '',
  triggerClassName = '',
  menuAlign = 'left',
  compact = false,
  active = false,
}: DropdownSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const generatedId = useId();
  const buttonId = id ?? generatedId;

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const desiredWidth = Math.max(rect.width, 200);
    const maxAllowedWidth = Math.min(280, vw - 24);
    const minWidth = Math.min(rect.width, maxAllowedWidth);

    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(288, openUpward ? spaceAbove - 8 : spaceBelow - 8));

    let left = menuAlign === 'right' ? rect.right - desiredWidth : rect.left;
    if (menuAlign === 'right') {
      left = Math.max(12, Math.min(left, vw - Math.max(minWidth, 180) - 12));
    } else {
      left = Math.max(12, Math.min(left, vw - Math.max(minWidth, 220) - 12));
    }

    const top = openUpward ? Math.max(12, rect.top - 8) : Math.min(vh - 12, rect.bottom + 8);

    setMenuPos({
      top,
      left,
      minWidth,
      maxHeight,
      openUpward,
    });
  }, [menuAlign]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [open, updatePosition]);

  const menuContent =
    open && menuPos ? (
      <div
        ref={menuRef}
        role="listbox"
        aria-labelledby={buttonId}
        style={{
          position: 'fixed',
          top: menuPos.top,
          left: menuPos.left,
          minWidth: menuPos.minWidth,
          maxWidth: '280px',
          maxHeight: menuPos.maxHeight,
          transform: menuPos.openUpward ? 'translateY(-100%)' : undefined,
        }}
        className="z-[65] w-max rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] shadow-xl p-1.5 overflow-y-auto animate-dropdown-in"
      >
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-sm transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#ECFDF5] text-[#0A5C46] font-bold'
                  : 'text-[var(--v-text)] font-medium hover:bg-[var(--v-bg)]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {opt.icon && <span className="shrink-0 flex items-center">{opt.icon}</span>}
                <span className="truncate">{opt.label}</span>
              </span>
              {isSelected && <Check className="w-4 h-4 text-[#0A5C46] shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label && (
        <label
          htmlFor={buttonId}
          className="block text-xs font-semibold text-[var(--v-muted)] mb-1.5"
        >
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ?? label}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border font-semibold cursor-pointer transition-all duration-150 active:scale-[0.99] hibiscus-focus ${
          compact ? 'px-3 py-2 text-[13px] min-h-[42px]' : 'px-3.5 py-2.5 text-sm min-h-[44px]'
        } ${
          open
            ? 'border-[#0A5C46] ring-2 ring-[#0A5C46]/15 bg-[var(--v-surface)] text-[var(--v-text)]'
            : active
            ? 'border-[#0A5C46]/40 bg-[#ECFDF5] text-[#0A5C46]'
            : 'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[#0A5C46]/70'
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.icon ? (
            <span className="shrink-0 flex items-center">{selected.icon}</span>
          ) : leadingIcon ? (
            <span className="shrink-0 flex items-center">{leadingIcon}</span>
          ) : null}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#0A5C46]' : active ? 'text-[#0A5C46]' : 'text-[var(--v-muted)]'
          }`}
          aria-hidden="true"
        />
      </button>

      {typeof document !== 'undefined' && menuContent ? createPortal(menuContent, document.body) : null}
    </div>
  );
}
