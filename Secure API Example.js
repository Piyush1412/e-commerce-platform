import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { productSearchSchema, validateAndSanitize, type ApiResponse } from '@/lib/validation'
import { z } from 'zod'

/**
 * GET /api/products
 * Fetches products with advanced filtering, pagination, and search
 * 
 * Security Features:
 * - Input validation with Zod
 * - SQL injection prevention via Prisma
 * - Rate limiting via middleware
 * - Sanitized output
 */
export async function GET(request: NextRequest) {
  try {
    // Parse and validate query parameters
    const { searchParams } = new URL(request.url)
    const rawParams = {
      q: searchParams.get('q'),
      category: searchParams.get('category'),
      minPrice: searchParams.get('minPrice'),
      maxPrice: searchParams.get('maxPrice'),
      minRating: searchParams.get('minRating'),
      inStock: searchParams.get('inStock'),
      sort: searchParams.get('sort'),
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
    }

    // Validate with Zod schema
    const params = validateAndSanitize(productSearchSchema, rawParams)

    // Build Prisma query with type safety
    const where: any = {
      isActive: true,
    }

    // Search filter
    if (params.q) {
      where.OR = [
        { name: { contains: params.q, mode: 'insensitive' } },
        { description: { contains: params.q, mode: 'insensitive' } },
        { tags: { has: params.q } },
      ]
    }

    // Category filter
    if (params.category) {
      where.categoryId = params.category
    }

    // Price range filter
    if (params.minPrice !== undefined || params.maxPrice !== undefined) {
      where.price = {}
      if (params.minPrice !== undefined) {
        where.price.gte = params.minPrice
      }
      if (params.maxPrice !== undefined) {
        where.price.lte = params.maxPrice
      }
    }

    // Rating filter
    if (params.minRating !== undefined) {
      where.avgRating = { gte: params.minRating }
    }

    // Stock filter
    if (params.inStock !== undefined) {
      where.stock = { gt: 0 }
    }

    // Sorting
    let orderBy: any = { createdAt: 'desc' }
    switch (params.sort) {
      case 'price-asc':
        orderBy = { price: 'asc' }
        break
      case 'price-desc':
        orderBy = { price: 'desc' }
        break
      case 'rating':
        orderBy = { avgRating: 'desc' }
        break
      case 'newest':
        orderBy = { createdAt: 'desc' }
        break
      case 'popular':
        orderBy = { totalReviews: 'desc' }
        break
    }

    // Pagination
    const skip = (params.page - 1) * params.limit
    const take = params.limit

    // Execute query with Prisma (SQL injection safe)
    const [products, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip,
        take,
        select: {
          id: true,
          name: true,
          slug: true,
          thumbnail: true,
          mrp: true,
          price: true,
          discount: true,
          avgRating: true,
          totalReviews: true,
          isAssured: true,
          stock: true,
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      }),
      prisma.product.count({ where }),
    ])

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / params.limit)
    const hasNextPage = params.page < totalPages
    const hasPreviousPage = params.page > 1

    // Return successful response
    const response: ApiResponse = {
      success: true,
      data: {
        products,
        pagination: {
          page: params.page,
          limit: params.limit,
          totalCount,
          totalPages,
          hasNextPage,
          hasPreviousPage,
        },
      },
    }

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    })
  } catch (error) {
    console.error('[API] GET /api/products error:', error)

    if (error instanceof z.ZodError) {
      const response: ApiResponse = {
        success: false,
        error: 'Invalid query parameters',
        details: error.errors,
      }
      return NextResponse.json(response, { status: 400 })
    }

    const response: ApiResponse = {
      success: false,
      error: 'Internal server error',
    }
    return NextResponse.json(response, { status: 500 })
  }
}

/**
 * POST /api/products
 * Creates a new product (Admin only)
 * 
 * Security Features:
 * - Role-based access control
 * - Input validation
 * - Audit logging
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication (placeholder - implement with NextAuth)
    const session = await getSession(request)
    if (!session || session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Parse request body
    const body = await request.json()

    // Validate with Zod
    const validatedData = validateAndSanitize(createProductSchema, body)

    // Create product in database
    const product = await prisma.product.create({
      data: {
        ...validatedData,
        avgRating: 0,
        totalReviews: 0,
      },
    })

    // Log admin action for audit trail
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: 'PRODUCT_CREATE',
        resource: 'Product',
        resourceId: product.id,
        ipAddress: request.ip ?? 'unknown',
        userAgent: request.headers.get('user-agent') ?? undefined,
        metadata: {
          productId: product.id,
          productName: product.name,
        },
        severity: 'INFO',
      },
    })

    return NextResponse.json(
      { success: true, data: product },
      { status: 201 }
    )
  } catch (error) {
    console.error('[API] POST /api/products error:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed',
          details: error.errors,
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Helper function to get session (placeholder)
async function getSession(request: NextRequest) {
  // In production, implement with NextAuth:
  // import { getServerSession } from 'next-auth'
  // return await getServerSession(authOptions)
  
  // For now, return null (unauthenticated)
  return null
}

// Import statements at the top (for reference)
import { createProductSchema } from '@/lib/validation'