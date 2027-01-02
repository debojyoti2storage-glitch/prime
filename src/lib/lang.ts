// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
export const LANGS = { en: 'English', bn: 'বাংলা', hi: 'हिन्दी' } as const
export type Lang = keyof typeof LANGS

function chosen(): Lang {
  if (typeof location === 'undefined') return 'en'
  const known = (code: string | null) => (code && Object.hasOwn(LANGS, code) ? (code as Lang) : null)
  const asked = known(new URLSearchParams(location.search).get('lang'))
  try {
    if (asked) localStorage.setItem('lang', asked)
    return asked ?? known(localStorage.getItem('lang')) ?? 'en'
  } catch {
    return asked ?? 'en'
  }
}

export const lang = chosen()
let words: Record<string, string> = {}

export async function loadWords(): Promise<void> {
  if (lang === 'en') return
  try {
    words = (lang === 'bn' ? await import('../lang/bn.json') : await import('../lang/hi.json')).default
    document.documentElement.lang = lang
  } catch {
  }
}

export function t(text: string, values: Record<string, string | number> = {}): string {
  return (words[text] ?? text).replace(/\{(\w+)\}/g, (all, name: string) => String(values[name] ?? all))
}
