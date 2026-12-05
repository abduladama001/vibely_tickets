import React, { useRef } from 'react';

interface SpotlightGridProps {
  className?: string;
  children: React.ReactNode;
}

export const SpotlightGrid: React.FC<SpotlightGridProps> = ({ className = '', children }) => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const grid = gridRef.current;
    if (!grid) return;
    const clientX = e.clientX;
    const clientY = e.clientY;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      grid.setAttribute('data-active', 'true');
      const cards = grid.querySelectorAll<HTMLElement>('.spotlight-card');
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--spot-x', `${clientX - rect.left}px`);
        card.style.setProperty('--spot-y', `${clientY - rect.top}px`);
      });
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    gridRef.current?.removeAttribute('data-active');
  };

  return (
    <div
      ref={gridRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`spotlight-grid ${className}`}
    >
      {children}
    </div>
  );
};
