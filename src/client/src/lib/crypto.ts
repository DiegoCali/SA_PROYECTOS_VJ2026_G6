const SALT = new TextEncoder().encode("quetxal-downloads-v1")
const ITERATIONS = 100000
const IV_LENGTH = 12

async function deriveKey(profileId: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(profileId.padEnd(8, "x")),
    "PBKDF2",
    false,
    ["deriveKey"]
  )
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: SALT, iterations: ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
}

export async function encryptBlob(
  blob: Blob,
  profileId: string
): Promise<{ iv: Uint8Array; encrypted: ArrayBuffer }> {
  const key = await deriveKey(profileId)
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const plaintext = await blob.arrayBuffer()
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plaintext)
  return { iv, encrypted }
}

export async function decryptBlob(
  iv: Uint8Array,
  encrypted: ArrayBuffer,
  profileId: string,
  mimeType = "video/mp4"
): Promise<Blob> {
  const key = await deriveKey(profileId)
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, encrypted)
  return new Blob([plaintext], { type: mimeType })
}
