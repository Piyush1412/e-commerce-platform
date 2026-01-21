import { z } from 'zod'

/**
 * Strict Input Validation Schemas using Zod
 * All API routes must validate inputs using these schemas to prevent:
 * - SQL Injection
 * - XSS (Cross-Site Scripting)
 * - Command Injection
 * - Path Traversal
 * - Buffer Overflow
 */

// Common validation patterns
const emailSchema = z
  .string()
  .email('Invalid email address')
  .min(5, 'Email must be at least 5 characters')
  .max(255, 'Email must not exceed 255 characters')
  .toLowerCase()
  .trim()

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must not exceed 128 characters')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
  )

const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
  .min(10, 'Phone number must be at least 10 digits')
  .max(15, 'Phone number must not exceed 15 digits')

const nameSchema = z
  .string()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must not exceed 100 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, hyphens, and apostrophes')
  .trim()

const addressLineSchema = z
  .string()
  .min(5, 'Address must be at least 5 characters')
  .max(255, 'Address must not exceed 255 characters')
  .trim()

const postalCodeSchema = z
  .string()
  .regex(/^\d{6}$/, 'Invalid postal code format (6 digits required)')

const citySchema = z
  .string()
  .min(2, 'City must be at least 2 characters')
  .max(100, 'City must not exceed 100 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'City name contains invalid characters')
  .trim()

// Auth Schemas
export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  name: nameSchema,
  phone: phoneSchema.optional(),
  agreeToTerms: z.boolean().refine(val => val === true, {
    message: 'You must agree to the terms and conditions'
  })
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword']
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
})

export const mfaSetupSchema = z.object({
  token: z.string().length(6, 'MFA token must be 6 digits').regex(/^\d{6}$/)
})

export const mfaVerifySchema = z.object({
  token: z.string().length(6, 'MFA token must be 6 digits').regex(/^\d{6}$/)
})

export const resetPasswordSchema = z.object({
  email: emailSchema
})

export const newPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema,
  confirmPassword: z.string()
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword']
})

// User Profile Schemas
export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  currentPassword: z.string().optional(),
  newPassword: passwordSchema.optional()
}).refine(
  data => {
    // If newPassword is provided, currentPassword must also be provided
    if (data.newPassword && !data.currentPassword) return false
    return true
  },
  {
    message: 'Current password is required to set a new password',
    path: ['currentPassword']
  }
)

// Address Schemas
export const addressSchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema,
  line1: addressLineSchema,
  line2: addressLineSchema.optional(),
  city: citySchema,
  state: z.string().min(2).max(100).trim(),
  postalCode: postalCodeSchema,
  country: z.string().length(2, 'Country code must be 2 characters').default('IN'),
  type: z.enum(['HOME', 'WORK', 'OTHER']).default('HOME'),
  isDefault: z.boolean().optional()
})

export const updateAddressSchema = addressSchema.partial()

// Product Schemas
export const createProductSchema = z.object({
  name: z.string().min(3).max(255).trim(),
  slug: z.string().min(3).max(255).toLowerCase().regex(/^[a-z0-9-]+$/),
  description: z.string().min(10).max(5000).trim(),
  shortDescription: z.string().max(500).trim().optional(),
  sku: z.string().min(3).max(50).regex(/^[A-Z0-9-]+$/),
  mrp: z.number().positive('MRP must be positive'),
  price: z.number().positive('Price must be positive'),
  discount: z.number().min(0).max(100),
  stock: z.number().int().min(0),
  categoryId: z.string().uuid(),
  brand: z.string().max(100).optional(),
  images: z.array(z.string().url()).min(1, 'At least one image is required').max(10),
  thumbnail: z.string().url(),
  specifications: z.record(z.any()).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  isFeatured: z.boolean().optional(),
  isAssured: z.boolean().optional()
})

export const updateProductSchema = createProductSchema.partial()

export const productSearchSchema = z.object({
  q: z.string().min(1).max(100).trim().optional(),
  category: z.string().uuid().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  inStock: z.coerce.boolean().optional(),
  sort: z.enum(['price-asc', 'price-desc', 'rating', 'newest', 'popular']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
})

// Cart Schemas
export const addToCartSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10, 'Maximum 10 items per product')
})

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(10)
})

// Order Schemas
export const createOrderSchema = z.object({
  shippingAddressId: z.string().uuid(),
  paymentMethod: z.enum(['CARD', 'UPI', 'NETBANKING', 'COD', 'WALLET']),
  couponCode: z.string().max(50).optional()
})

export const updateOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'])
})

// Review Schemas
export const createReviewSchema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(200).trim().optional(),
  comment: z.string().min(10, 'Review must be at least 10 characters').max(2000).trim()
})

export const updateReviewSchema = createReviewSchema.omit({ productId: true }).partial()

// Search Suggestions Schema
export const searchSuggestionsSchema = z.object({
  q: z.string().min(1).max(100).trim()
})

// Admin Schemas
export const adminUserUpdateSchema = z.object({
  role: z.enum(['CUSTOMER', 'ADMIN', 'VENDOR', 'SUPPORT']).optional(),
  isActive: z.boolean().optional(),
  isVerified: z.boolean().optional()
})

// Payment Webhook Schema
export const paymentWebhookSchema = z.object({
  orderId: z.string(),
  paymentId: z.string(),
  status: z.enum(['success', 'failed', 'pending']),
  amount: z.number().positive(),
  signature: z.string()
})

/**
 * Sanitize input to prevent XSS
 * Removes potentially dangerous HTML/JavaScript
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>'"]/g, '') // Remove HTML/XML special chars
    .trim()
}

/**
 * Validate and sanitize user input
 * Use this wrapper for all API route handlers
 */
export function validateAndSanitize<T extends z.ZodType>(
  schema: T,
  data: unknown
): z.infer<T> {
  // Parse with Zod
  const validated = schema.parse(data)
  
  // Additional sanitization for string fields
  if (typeof validated === 'object' && validated !== null) {
    const sanitized: any = {}
    
    for (const [key, value] of Object.entries(validated)) {
      if (typeof value === 'string') {
        sanitized[key] = sanitizeInput(value)
      } else {
        sanitized[key] = value
      }
    }
    
    return sanitized
  }
  
  return validated
}

/**
 * API Response wrapper for consistent error handling
 */
export type ApiResponse<T = any> = 
  | { success: true; data: T }
  | { success: false; error: string; details?: any }

/**
 * Create a type-safe API handler with validation
 */
export function createApiHandler<TInput extends z.ZodType, TOutput>(
  schema: TInput,
  handler: (input: z.infer<TInput>) => Promise<TOutput>
) {
  return async (rawInput: unknown): Promise<ApiResponse<TOutput>> => {
    try {
      // Validate input
      const validatedInput = validateAndSanitize(schema, rawInput)
      
      // Execute handler
      const result = await handler(validatedInput)
      
      return { success: true, data: result }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          error: 'Validation failed',
          details: error.errors
        }
      }
      
      console.error('API Handler Error:', error)
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      }
    }
  }
}