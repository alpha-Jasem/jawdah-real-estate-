// Renders exactly the <svg> that lucide.createIcons() produces for <i data-lucide="…">,
// using the same icon set (lucide latest, aliases included).
import { createElement, type CSSProperties } from 'react';
import { icons } from 'lucide';

const toPascal = (s: string) => s.replace(/(^|-)([a-z0-9])/g, (_m, _a, b) => b.toUpperCase());

type Props = { name: string; size?: number; width?: number | string; height?: number | string; style?: CSSProperties; className?: string; id?: string };

export function Icon({ name, size, width, height, style, className, id }: Props) {
  const node = (icons as any)[toPascal(name)] as Array<[string, Record<string, any>]> | undefined;
  if (!node) return null;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width ?? size ?? 24}
      height={height ?? size ?? 24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-lucide={name}
      aria-hidden="true"
      className={`lucide lucide-${name}${className ? ' ' + className : ''}`}
      style={style}
      id={id}
    >
      {node.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}
