import React from 'react';
import {
  Compass,
  Cpu,
  Mic2,
  Music2,
  Palette,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { EventCategory } from '../types/vibely';

interface CategoryIconProps {
  category?: EventCategory | 'All vibes' | string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  className = 'w-4 h-4',
}) => {
  switch (category) {
    case 'Music & Nightlife':
      return <Music2 className={className} aria-hidden="true" />;
    case 'Tech & Founders':
      return <Cpu className={className} aria-hidden="true" />;
    case 'Food & Culture':
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    case 'Comedy & Stage':
      return <Mic2 className={className} aria-hidden="true" />;
    case 'Worship & Choir':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'Art & Markets':
      return <Palette className={className} aria-hidden="true" />;
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
};
