import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

/** Just enough of Google Sheets to run bookings/Code.gs here. */
export function fakeGoogle() {
  const sheets = new Map<string, unknown[][]>()
  const cache = new Map<string, string>()
  const sheet = (name: string) => {
    const rows = sheets.get(name)!
    return {
      getDataRange: () => ({ getValues: () => rows.map((r) => [...r]) }),
      appendRow: (r: unknown[]) => void rows.push(r),
      setFrozenRows: () => {},
      getRange: (row: number, col: number) => ({
        setNumberFormat: () => {},
        setDataValidation: () => {},
        setValues: (v: unknown[][]) => v.forEach((line, i) => line.forEach((x, j) => ((rows[row - 1 + i] ??= [])[col - 1 + j] = x))),
      }),
    }
  }
  const book = { getSheetByName: (n: string) => (sheets.has(n) ? sheet(n) : null), insertSheet: (n: string) => (sheets.set(n, []), sheet(n)) }
  const rule = { requireValueInList: () => rule, setAllowInvalid: () => rule, build: () => ({}) }
  const env = {
    SpreadsheetApp: { getActiveSpreadsheet: () => book, newDataValidation: () => rule, flush: () => {} },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => cache.get(k) ?? null, put: (k: string, v: string) => void cache.set(k, v), remove: (k: string) => void cache.delete(k) }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
  }
  return { env, sheets, cache }
}

/** The real script, with a password and first statuses filled in the way `npm run staff-setup` does. */
export function bookingScript(env: object, password: string, start: Record<string, string>) {
  const code = readFileSync('bookings/Code.gs', 'utf8').replace("'__PASSWORD__'", JSON.stringify(password)).replace('__START__', JSON.stringify(start))
  return runInNewContext(`${code};({ doGet, doPost })`, env) as { doGet(): string; doPost(e: { postData: { contents: string } }): string }
}
