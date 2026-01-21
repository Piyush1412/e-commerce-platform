import crypto from 'crypto'

/**
 * Military-Grade Encryption Utilities (AES-256-GCM)
 * 
 * Uses AES-256-GCM for authenticated encryption with additional data.
 * All sensitive PII (Personally Identifiable Information) must be encrypted
 * before storing in the database.
 */

const ALGORITHM = 'aes-256-gcm'
const KEY_LENGTH = 32 // 256 bits
const IV_LENGTH = 16 // 128 bits
const AUTH_TAG_LENGTH = 16 // 128 bits
const SALT_LENGTH = 64

// Ensure encryption key is properly configured
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY
if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length !== KEY_LENGTH * 2) {
  throw new Error(
    'ENCRYPTION_KEY must be 64 hex characters (32 bytes). ' +
    'Generate with: openssl rand -hex 32'
  )
}

const masterKey = Buffer.from(ENCRYPTION_KEY, 'hex')

/**
 * Derives a key from the master key using PBKDF2
 * This adds an extra layer of security by using key derivation
 */
function deriveKey(salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(masterKey, salt, 100000, KEY_LENGTH, 'sha256')
}

/**
 * Encrypts sensitive data using AES-256-GCM
 * Returns base64-encoded string containing: salt:iv:authTag:ciphertext
 * 
 * @param plaintext - The data to encrypt
 * @returns Encrypted string in format: salt:iv:authTag:ciphertext
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) return ''
  
  try {
    // Generate random salt and IV for each encryption
    const salt = crypto.randomBytes(SALT_LENGTH)
    const iv = crypto.randomBytes(IV_LENGTH)
    
    // Derive encryption key from master key and salt
    const key = deriveKey(salt)
    
    // Create cipher
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
    
    // Encrypt the plaintext
    let ciphertext = cipher.update(plaintext, 'utf8', 'base64')
    ciphertext += cipher.final('base64')
    
    // Get authentication tag
    const authTag = cipher.getAuthTag()
    
    // Combine all components: salt:iv:authTag:ciphertext
    const encrypted = [
      salt.toString('base64'),
      iv.toString('base64'),
      authTag.toString('base64'),
      ciphertext
    ].join(':')
    
    return encrypted
  } catch (error) {
    console.error('Encryption error:', error)
    throw new Error('Failed to encrypt data')
  }
}

/**
 * Decrypts data encrypted with the encrypt function
 * 
 * @param encryptedData - Encrypted string in format: salt:iv:authTag:ciphertext
 * @returns Decrypted plaintext
 */
export function decrypt(encryptedData: string): string {
  if (!encryptedData) return ''
  
  try {
    // Split the encrypted data into components
    const parts = encryptedData.split(':')
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted data format')
    }
    
    const [saltB64, ivB64, authTagB64, ciphertext] = parts
    
    // Convert from base64
    const salt = Buffer.from(saltB64, 'base64')
    const iv = Buffer.from(ivB64, 'base64')
    const authTag = Buffer.from(authTagB64, 'base64')
    
    // Derive the same key using salt
    const key = deriveKey(salt)
    
    // Create decipher
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(authTag)
    
    // Decrypt the ciphertext
    let plaintext = decipher.update(ciphertext, 'base64', 'utf8')
    plaintext += decipher.final('utf8')
    
    return plaintext
  } catch (error) {
    console.error('Decryption error:', error)
    throw new Error('Failed to decrypt data')
  }
}

/**
 * Hashes sensitive data using SHA-256
 * Use this for data that needs to be compared but never decrypted (e.g., searching)
 * 
 * @param data - Data to hash
 * @returns Hex-encoded hash
 */
export function hash(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex')
}

/**
 * Generates a secure random token
 * Useful for session tokens, verification codes, etc.
 * 
 * @param length - Length of token in bytes (default: 32)
 * @returns Hex-encoded random token
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex')
}

/**
 * Hashes a password using bcrypt-like approach with PBKDF2
 * For actual production use, prefer bcrypt or argon2 libraries
 * 
 * @param password - Plain text password
 * @returns Hashed password with salt
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex')
  return `${salt}:${hash}`
}

/**
 * Verifies a password against a hash
 * 
 * @param password - Plain text password to verify
 * @param hashedPassword - Hashed password from database
 * @returns True if password matches
 */
export function verifyPassword(password: string, hashedPassword: string): boolean {
  const [salt, originalHash] = hashedPassword.split(':')
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex')
  return hash === originalHash
}

/**
 * Encrypts an object by encrypting each field
 * Useful for encrypting entire address or user profile objects
 * 
 * @param obj - Object to encrypt
 * @param fields - Array of field names to encrypt
 * @returns Object with encrypted fields
 */
export function encryptFields<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): T {
  const encrypted = { ...obj }
  
  for (const field of fields) {
    if (encrypted[field] && typeof encrypted[field] === 'string') {
      encrypted[field] = encrypt(encrypted[field] as string) as any
    }
  }
  
  return encrypted
}

/**
 * Decrypts an object by decrypting specific fields
 * 
 * @param obj - Object with encrypted fields
 * @param fields - Array of field names to decrypt
 * @returns Object with decrypted fields
 */
export function decryptFields<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): T {
  const decrypted = { ...obj }
  
  for (const field of fields) {
    if (decrypted[field] && typeof decrypted[field] === 'string') {
      try {
        decrypted[field] = decrypt(decrypted[field] as string) as any
      } catch (error) {
        console.error(`Failed to decrypt field: ${String(field)}`)
        decrypted[field] = null as any
      }
    }
  }
  
  return decrypted
}

/**
 * Redacts sensitive information for logging
 * Shows only first and last 2 characters
 * 
 * @param value - Value to redact
 * @returns Redacted string
 */
export function redact(value: string): string {
  if (!value || value.length <= 4) return '****'
  return `${value.substring(0, 2)}****${value.substring(value.length - 2)}`
}

// Example usage in Prisma middleware:
/*
prisma.$use(async (params, next) => {
  // Encrypt before create/update
  if (params.model === 'User' && (params.action === 'create' || params.action === 'update')) {
    if (params.args.data.encryptedPhone) {
      params.args.data.encryptedPhone = encrypt(params.args.data.encryptedPhone)
    }
    if (params.args.data.encryptedAddress) {
      params.args.data.encryptedAddress = encrypt(params.args.data.encryptedAddress)
    }
  }
  
  const result = await next(params)
  
  // Decrypt after read
  if (params.model === 'User' && (params.action === 'findUnique' || params.action === 'findFirst')) {
    if (result?.encryptedPhone) {
      result.encryptedPhone = decrypt(result.encryptedPhone)
    }
    if (result?.encryptedAddress) {
      result.encryptedAddress = decrypt(result.encryptedAddress)
    }
  }
  
  return result
})
*/