import crypto from "crypto"

const PASSWORD_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%"

export function generateRandomPassword(length = 14) {
  let password = ""

  do {
    password = Array.from({ length }, () =>
      PASSWORD_ALPHABET[crypto.randomInt(0, PASSWORD_ALPHABET.length)]
    ).join("")
  } while (
    !/[A-Za-z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  )

  return password
}
