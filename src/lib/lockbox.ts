/**
 * Locks a piece of text with a password. The site is public and has no server of its own, so the prices
 * travel locked and the password itself is nowhere in it. How safe that is depends on the password.
 */
export interface LockedBox {
  /** How often the password is stirred: makes guessing slow. */
  rounds: number
  salt: string
  iv: string
  data: string
}

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const toBytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

async function keyFor(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number, use: 'encrypt' | 'decrypt') {
  const typed = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, typed, { name: 'AES-GCM', length: 256 }, false, [use])
}

export async function lock(password: string, text: string, rounds = 600_000): Promise<LockedBox> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await keyFor(password, salt, rounds, 'encrypt')
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text))
  return { rounds, salt: toText(salt), iv: toText(iv), data: toText(new Uint8Array(data)) }
}

/** The text, or null when the password is wrong. */
export async function unlock(password: string, box: LockedBox): Promise<string | null> {
  const key = await keyFor(password, toBytes(box.salt), box.rounds, 'decrypt')
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(box.iv) }, key, toBytes(box.data)))
  } catch {
    return null
  }
}
