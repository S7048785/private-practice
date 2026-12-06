const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz'

/**
 * 短 id：前缀 + 8 位 base36（约 41 bit 随机）。
 * 单用户本机场景足够，同时可读性比 UUID 好；需要全局唯一时换成 UUID 即可。
 */
export function newId(prefix: string, length = 8): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  let out = ''
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length]
  return `${prefix}-${out}`
}
