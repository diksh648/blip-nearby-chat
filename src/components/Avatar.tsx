import type { CSSProperties } from 'react';
import { initialsOf } from '../utils';

interface AvatarProps {
  name: string;
  color: string;
  size?: number;
  className?: string;
  ring?: boolean;
}

export function Avatar({ name, color, size = 44, className = '', ring = false }: AvatarProps) {
  const style: CSSProperties = {
    width: size,
    height: size,
    background: color,
    fontSize: Math.max(11, Math.round(size * 0.33)),
  };
  return (
    <span className={`avatar ${ring ? 'avatar-ring' : ''} ${className}`} style={style} aria-hidden="true">
      <span>{initialsOf(name)}</span>
    </span>
  );
}
