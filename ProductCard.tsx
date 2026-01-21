'use client'

import { motion } from 'framer-motion'
import Image from 'next/image'
import Link from 'next/link'
import { Star, Heart } from 'lucide-react'
import { useState } from 'react'

interface ProductCardProps {
  id: string
  name: string
  slug: string
  thumbnail: string
  mrp: number
  price: number
  discount: number
  avgRating?: number
  totalReviews?: number
  isAssured?: boolean
  inStock?: boolean
  onWishlistToggle?: (id: string) => void
  isInWishlist?: boolean
}

export default function ProductCard({
  id,
  name,
  slug,
  thumbnail,
  mrp,
  price,
  discount,
  avgRating = 0,
  totalReviews = 0,
  isAssured = false,
  inStock = true,
  onWishlistToggle,
  isInWishlist = false,
}: ProductCardProps) {
  const [isWishlisted, setIsWishlisted] = useState(isInWishlist)
  const [imageError, setImageError] = useState(false)

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsWishlisted(!isWishlisted)
    onWishlistToggle?.(id)
  }

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const truncateName = (text: string, maxLength: number = 50) => {
    return text.length > maxLength ? `${text.substring(0, maxLength)}...` : text
  }

  return (
    <Link href={`/product/${slug}`}>
      <motion.div
        whileHover={{ y: -4 }}
        transition={{ duration: 0.2 }}
        className="bg-white rounded-sm shadow-card hover:shadow-card-hover transition-shadow duration-200 overflow-hidden h-full flex flex-col relative group"
      >
        {/* Wishlist Button */}
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={handleWishlistClick}
          className="absolute top-2 right-2 z-10 bg-white rounded-full p-2 shadow-md opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        >
          <Heart
            className={`w-4 h-4 ${
              isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-600'
            }`}
          />
        </motion.button>

        {/* Discount Badge */}
        {discount > 0 && (
          <div className="absolute top-2 left-2 z-10">
            <div className="bg-success text-white text-xs font-bold px-2 py-1 rounded-sm">
              {discount}% OFF
            </div>
          </div>
        )}

        {/* Product Image */}
        <div className="relative w-full pt-[100%] bg-background overflow-hidden">
          {!imageError ? (
            <Image
              src={thumbnail || '/placeholder-product.jpg'}
              alt={name}
              fill
              className="object-contain p-4 group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
              <span className="text-gray-400 text-sm">No Image</span>
            </div>
          )}
        </div>

        {/* Product Details */}
        <div className="p-3 flex-1 flex flex-col">
          {/* f-assured Badge */}
          {isAssured && (
            <div className="mb-2">
              <div className="inline-flex items-center gap-1 bg-background px-2 py-0.5 rounded-sm">
                <span className="text-[10px] font-bold text-primary">f</span>
                <span className="text-[10px] text-gray-600">Assured</span>
              </div>
            </div>
          )}

          {/* Product Name */}
          <h3 className="text-sm text-gray-800 mb-2 line-clamp-2 min-h-[2.5rem]">
            {truncateName(name)}
          </h3>

          {/* Rating */}
          {avgRating > 0 && (
            <div className="flex items-center gap-1.5 mb-2">
              <div className="flex items-center gap-1 bg-rating px-1.5 py-0.5 rounded-sm">
                <span className="text-xs font-semibold text-white">
                  {avgRating.toFixed(1)}
                </span>
                <Star className="w-3 h-3 fill-white text-white" />
              </div>
              <span className="text-xs text-gray-500">
                ({totalReviews.toLocaleString()})
              </span>
            </div>
          )}

          {/* Pricing */}
          <div className="mt-auto">
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-lg font-semibold text-gray-900">
                {formatPrice(price)}
              </span>
              {discount > 0 && (
                <span className="text-sm text-gray-400 line-through">
                  {formatPrice(mrp)}
                </span>
              )}
            </div>

            {/* Stock Status */}
            {!inStock && (
              <div className="text-xs text-red-600 font-medium">Out of Stock</div>
            )}
          </div>

          {/* Delivery Info */}
          <div className="mt-2 pt-2 border-t border-gray-100">
            <p className="text-xs text-gray-600">
              Free delivery
            </p>
          </div>
        </div>

        {/* Hover Effect Overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          whileHover={{ opacity: 1 }}
          className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-primary to-accent"
        />
      </motion.div>
    </Link>
  )
}

// Grid Container Component for responsive layout
export function ProductGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
      {children}
    </div>
  )
}

// Skeleton Loader for Product Cards
export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-sm shadow-card overflow-hidden h-full flex flex-col animate-pulse">
      <div className="relative w-full pt-[100%] bg-gray-200" />
      <div className="p-3 flex-1 flex flex-col gap-2">
        <div className="h-3 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-200 rounded w-1/2" />
        <div className="h-4 bg-gray-200 rounded w-1/3 mt-2" />
        <div className="h-3 bg-gray-200 rounded w-2/3 mt-auto" />
      </div>
    </div>
  )
}