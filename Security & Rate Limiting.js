import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

// Initialize Redis for rate limiting
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.UPSTASH_REDIS_REST_TOKEN || '',
})

// Rate limiters for different endpoints
const authRateLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, '15 m'), // 5 requests per 15 minutes
  analytics: true,
  prefix: '@auth',
})

const apiRateLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, '1 m'), // 100 requests per minute
  analytics: true,
  prefix: '@api',
})

const searchRateLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(30, '1 m'), // 30 searches per minute
  analytics: true,
  prefix: '@search',
})

// Audit log helper
async function logSecurityEvent(
  request: NextRequest,
  action: string,
  metadata?: Record<string, any>
) {
  const ip = request.ip ?? request.headers.get('x-forwarded-for') ?? 'unknown'
  const userAgent = request.headers.get('user-agent') ?? 'unknown'
  
  // In production, this would write to database via API route
  console.log('[SECURITY]', {
    timestamp: new Date().toISOString(),
    action,
    ip,
    userAgent,
    path: request.nextUrl.pathname,
    ...metadata,
  })
}

// IP-based identifier for rate limiting
function getIdentifier(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0] : request.ip
  return ip ?? 'anonymous'
}

// Main middleware function
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const identifier = getIdentifier(request)
  
  // 1. RATE LIMITING based on route
  let rateLimitResult
  
  if (pathname.startsWith('/api/auth')) {
    // Strict rate limiting for auth endpoints
    rateLimitResult = await authRateLimiter.limit(identifier)
    
    if (!rateLimitResult.success) {
      await logSecurityEvent(request, 'RATE_LIMIT_EXCEEDED', {
        endpoint: 'auth',
        identifier,
      })
      
      return new NextResponse(
        JSON.stringify({
          error: 'Too many requests. Please try again later.',
          retryAfter: rateLimitResult.reset,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(Math.ceil((rateLimitResult.reset - Date.now()) / 1000)),
            'X-RateLimit-Limit': String(rateLimitResult.limit),
            'X-RateLimit-Remaining': String(rateLimitResult.remaining),
            'X-RateLimit-Reset': String(rateLimitResult.reset),
          },
        }
      )
    }
  } else if (pathname.startsWith('/api/search')) {
    // Moderate rate limiting for search
    rateLimitResult = await searchRateLimiter.limit(identifier)
    
    if (!rateLimitResult.success) {
      return new NextResponse(
        JSON.stringify({ error: 'Search rate limit exceeded' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    }
  } else if (pathname.startsWith('/api/')) {
    // General API rate limiting
    rateLimitResult = await apiRateLimiter.limit(identifier)
    
    if (!rateLimitResult.success) {
      return new NextResponse(
        JSON.stringify({ error: 'API rate limit exceeded' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    }
  }

  // 2. SECURITY HEADERS (additional to next.config.js)
  const response = NextResponse.next()
  
  // Add rate limit headers if rate limiting was applied
  if (rateLimitResult) {
    response.headers.set('X-RateLimit-Limit', String(rateLimitResult.limit))
    response.headers.set('X-RateLimit-Remaining', String(rateLimitResult.remaining))
  }
  
  // Add security identifiers
  response.headers.set('X-Request-Id', crypto.randomUUID())
  response.headers.set('X-Content-Type-Options', 'nosniff')
  
  // 3. AUTHENTICATION CHECK for protected routes
  if (pathname.startsWith('/account') || pathname.startsWith('/checkout')) {
    const token = request.cookies.get('session-token')?.value
    
    if (!token) {
      await logSecurityEvent(request, 'UNAUTHORIZED_ACCESS_ATTEMPT', {
        path: pathname,
      })
      
      // Redirect to login
      return NextResponse.redirect(new URL('/login', request.url))
    }
    
    // In production, verify JWT token here
    // const isValid = await verifyToken(token)
    // if (!isValid) return NextResponse.redirect(new URL('/login', request.url))
  }

  // 4. AUDIT LOGGING for sensitive operations
  if (
    pathname.startsWith('/api/orders') ||
    pathname.startsWith('/api/payment') ||
    pathname.startsWith('/api/auth')
  ) {
    await logSecurityEvent(request, 'API_ACCESS', {
      endpoint: pathname,
      method: request.method,
    })
  }

  // 5. PREVENT CLICKJACKING on payment pages
  if (pathname.includes('/checkout') || pathname.includes('/payment')) {
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set('Content-Security-Policy', "frame-ancestors 'none'")
  }

  // 6. BLOCK SUSPICIOUS PATTERNS
  const suspiciousPatterns = [
    /\.\.\//, // Path traversal
    /<script/i, // XSS attempts
    /union.*select/i, // SQL injection
    /javascript:/i, // JavaScript protocol
  ]
  
  const fullUrl = request.nextUrl.toString()
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(fullUrl)) {
      await logSecurityEvent(request, 'SUSPICIOUS_PATTERN_DETECTED', {
        pattern: pattern.toString(),
        url: fullUrl,
        severity: 'CRITICAL',
      })
      
      return new NextResponse('Forbidden', { status: 403 })
    }
  }

  return response
}

// Configure which routes the middleware runs on
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
    '/api/:path*',
  ],
}