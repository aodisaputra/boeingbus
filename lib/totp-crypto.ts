import crypto from "crypto"

const PREFIX = "enc:v1:"

function encryptionKey() {
  const raw = process.env.TOTP_ENCRYPTION_KEY
  if (!raw) throw new Error("TOTP_ENCRYPTION_KEY belum dikonfigurasi.")
  const key = Buffer.from(raw, "base64")
  if (key.length !== 32) throw new Error("TOTP_ENCRYPTION_KEY harus 32 byte base64.")
  return key
}

export function encryptTotpSecret(secret: string) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`
}

export function decryptTotpSecret(value: string) {
  if (!value.startsWith(PREFIX)) return value
  const [ivEncoded, tagEncoded, dataEncoded] = value.slice(PREFIX.length).split(":")
  if (!ivEncoded || !tagEncoded || !dataEncoded) {
    throw new Error("Format secret TOTP terenkripsi tidak valid.")
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivEncoded, "base64url")
  )
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"))
  return Buffer.concat([
    decipher.update(Buffer.from(dataEncoded, "base64url")),
    decipher.final(),
  ]).toString("utf8")
}
