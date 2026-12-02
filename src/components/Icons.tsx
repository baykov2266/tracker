/**
 * Иконки интерфейса — SVG вместо эмодзи.
 *
 * Эмодзи (🚶 🚌 ✕ ✓ 📲) на iPhone рисуются системным шрифтом и «плывут»:
 * разный размер, базлайн и вес. SVG-иконки выглядят одинаково на всех
 * устройствах и масштабируются без размытия.
 */

type IconProps = {
  className?: string;
  size?: number;
  strokeWidth?: number;
};

function base(size: number) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true,
    focusable: false as const,
  };
}

export function IconWalk({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13" cy="4" r="1.6" fill="currentColor" stroke="none" />
      <path d="M11.5 8.5 9 11l1.5 3.5L9.5 21" />
      <path d="M13 7.5 16 9l2 3" />
      <path d="M12.5 12.5 16 15l-.5 3.5" />
    </svg>
  );
}

export function IconBus({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3" width="16" height="14" rx="2.5" />
      <path d="M4 10.5h16" />
      <path d="M8.5 3v7.5M15.5 3v7.5" />
      <circle cx="8" cy="19.5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="16" cy="19.5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconClose({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function IconCheck({ className, size = 16, strokeWidth = 2.2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

export function IconDownload({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v11" />
      <path d="M7.5 10.5 12 15l4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </svg>
  );
}

export function IconPlay({ className, size = 16 }: IconProps) {
  return (
    <svg {...base(size)} className={className} fill="currentColor">
      <path d="M8 5.2c0-.6.7-1 1.2-.7l9 6.1c.4.3.4.9 0 1.2l-9 6.1c-.5.3-1.2-.1-1.2-.7V5.2Z" />
    </svg>
  );
}

export function IconArrowDown({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4.5v15" />
      <path d="M6 13.5 12 19.5l6-6" />
    </svg>
  );
}

export function IconDots({ className, size = 16 }: IconProps) {
  return (
    <svg {...base(size)} className={className} fill="currentColor">
      <circle cx="12" cy="5.5" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="12" cy="18.5" r="1.7" />
    </svg>
  );
}

export function IconShare({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3.5v11" />
      <path d="M8 7l4-3.5L16 7" />
      <path d="M5 12.5v6a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-6" />
    </svg>
  );
}

export function IconPhone({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </svg>
  );
}

export function IconPlus({ className, size = 16, strokeWidth = 2.2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round">
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  );
}

export function IconBraces({ className, size = 16, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4.5c-2 0-2.5.9-2.5 2.5v2.2c0 1.1-.6 1.8-1.5 2.3.9.5 1.5 1.2 1.5 2.3V16c0 1.6.5 2.5 2.5 2.5" />
      <path d="M15 4.5c2 0 2.5.9 2.5 2.5v2.2c0 1.1.6 1.8 1.5 2.3-.9.5-1.5 1.2-1.5 2.3V16c0 1.6-.5 2.5-2.5 2.5" />
    </svg>
  );
}
