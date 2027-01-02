// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const SYMBOLS = {
  filter: <path d="M4 4.5h16l-6.2 7.6v6.4L10.2 21v-8.9z" fill="currentColor" />,
  heart: <path d="M12 20.3S3.5 15.4 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.1-8.5 11-8.5 11Z" />,
  ask: (
    <>
      <path d="M20.5 11.2c0 4.2-3.8 7.5-8.5 7.5-.9 0-1.8-.1-2.6-.4L4.6 20.8l1.3-4A7 7 0 0 1 3.5 11.2C3.5 7 7.3 3.7 12 3.7s8.5 3.3 8.5 7.5Z" />
      <path d="M9.8 9.2c.2-1.3 1.1-2 2.3-2 1.3 0 2.3.8 2.3 1.9 0 1.7-2.3 1.8-2.3 3.3M12.1 15.1v.1" />
    </>
  ),
  list: <path d="M9 6h11.5M9 12h11.5M9 18h11.5M4.2 6v.01M4.2 12v.01M4.2 18v.01" />,
  building: <path d="M6 21V3.5h12V21M3.5 21h17M10 7.5v.01M14 7.5v.01M10 11.5v.01M14 11.5v.01M10.2 21v-4.5h3.6V21" />,
  globe: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.3 12h17.4M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" />,
  printer: <path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 13.5h10V21H7z" />,
  available: <path d="M3.5 11.5 12 4l8.5 7.5M6 9.8V20h12V9.8M9 14.5l2.2 2.2L15.3 12.5" />,
}

export function Symbol({ name, filled = false }: { name: keyof typeof SYMBOLS; filled?: boolean }) {
  return (
    <svg className={filled ? 'symbol symbol--on' : 'symbol'} viewBox="0 0 24 24" width="22" height="22" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SYMBOLS[name]}
    </svg>
  )
}
