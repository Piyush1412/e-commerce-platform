'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { Search, ShoppingCart, User, ChevronDown, Menu, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import debounce from 'lodash/debounce'

interface NavbarProps {
  cartItemCount?: number
  isLoggedIn?: boolean
  userName?: string
}

interface SearchSuggestion {
  id: string
  name: string
  category?: string
}

export default function Navbar({ 
  cartItemCount = 0, 
  isLoggedIn = false,
  userName = 'Guest'
}: NavbarProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)

  // Debounced search function
  const fetchSuggestions = useCallback(
    debounce(async (query: string) => {
      if (query.length < 2) {
        setSuggestions([])
        return
      }

      try {
        // API call to fetch suggestions
        const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(query)}`)
        const data = await response.json()
        setSuggestions(data.suggestions || [])
      } catch (error) {
        console.error('Search suggestions error:', error)
        setSuggestions([])
      }
    }, 300),
    []
  )

  useEffect(() => {
    fetchSuggestions(searchQuery)
  }, [searchQuery, fetchSuggestions])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`)
      setShowSuggestions(false)
    }
  }

  const handleSuggestionClick = (suggestion: SearchSuggestion) => {
    setSearchQuery(suggestion.name)
    router.push(`/product/${suggestion.id}`)
    setShowSuggestions(false)
  }

  return (
    <>
      {/* Main Navbar */}
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className="sticky top-0 z-50 bg-primary shadow-navbar"
      >
        <div className="max-w-[1400px] mx-auto px-4">
          <div className="flex items-center justify-between h-14 md:h-16">
            {/* Logo */}
            <Link href="/" className="flex items-center">
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex items-center"
              >
                <div className="text-white font-bold text-xl md:text-2xl italic">
                  FlipShop
                </div>
                <div className="hidden md:flex flex-col ml-1 text-[10px] leading-3">
                  <span className="text-yellow-400">Explore</span>
                  <span className="text-yellow-400 italic">Plus+</span>
                </div>
              </motion.div>
            </Link>

            {/* Search Bar - Desktop */}
            <div className="hidden md:flex flex-1 max-w-2xl mx-4 relative">
              <form onSubmit={handleSearch} className="w-full relative">
                <input
                  type="text"
                  placeholder="Search for products, brands and more"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setShowSuggestions(true)
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  className="w-full h-9 px-4 pr-12 rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <button
                  type="submit"
                  className="absolute right-0 top-0 h-9 w-12 flex items-center justify-center bg-white hover:bg-gray-50 rounded-r-sm"
                >
                  <Search className="w-4 h-4 text-primary" />
                </button>

                {/* Search Suggestions */}
                <AnimatePresence>
                  {showSuggestions && suggestions.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute top-full left-0 right-0 mt-1 bg-white rounded-sm shadow-lg max-h-96 overflow-y-auto z-50"
                      onMouseLeave={() => setShowSuggestions(false)}
                    >
                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion.id}
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="w-full px-4 py-2.5 text-left hover:bg-background flex items-center gap-3 border-b border-gray-100 last:border-0"
                        >
                          <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <div>
                            <div className="text-sm text-gray-900">{suggestion.name}</div>
                            {suggestion.category && (
                              <div className="text-xs text-gray-500">{suggestion.category}</div>
                            )}
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            </div>

            {/* Right Side Actions */}
            <div className="flex items-center gap-2 md:gap-6">
              {/* Login/User Menu */}
              <div className="relative">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-1 text-white hover:bg-primary-600 px-3 py-1.5 rounded-sm"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden md:inline text-sm font-medium">
                    {isLoggedIn ? userName : 'Login'}
                  </span>
                  <ChevronDown className="w-3 h-3" />
                </motion.button>

                {/* User Dropdown Menu */}
                <AnimatePresence>
                  {showUserMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute right-0 top-full mt-2 w-56 bg-white rounded-sm shadow-lg py-2 z-50"
                      onMouseLeave={() => setShowUserMenu(false)}
                    >
                      {isLoggedIn ? (
                        <>
                          <Link
                            href="/account"
                            className="block px-4 py-2.5 text-sm hover:bg-background border-b"
                          >
                            My Profile
                          </Link>
                          <Link
                            href="/orders"
                            className="block px-4 py-2.5 text-sm hover:bg-background"
                          >
                            Orders
                          </Link>
                          <Link
                            href="/wishlist"
                            className="block px-4 py-2.5 text-sm hover:bg-background"
                          >
                            Wishlist
                          </Link>
                          <button className="w-full text-left px-4 py-2.5 text-sm hover:bg-background border-t text-red-600">
                            Logout
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="px-4 py-3 border-b">
                            <p className="text-sm text-gray-600 mb-2">New customer?</p>
                            <Link
                              href="/signup"
                              className="text-sm text-primary font-medium hover:underline"
                            >
                              Sign Up
                            </Link>
                          </div>
                          <Link
                            href="/login"
                            className="block px-4 py-2.5 text-sm hover:bg-background"
                          >
                            Login
                          </Link>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Cart */}
              <Link href="/cart">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center gap-2 text-white hover:bg-primary-600 px-3 py-1.5 rounded-sm relative"
                >
                  <ShoppingCart className="w-5 h-5" />
                  <span className="hidden md:inline text-sm font-medium">Cart</span>
                  {cartItemCount > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-1 -right-1 bg-accent text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center"
                    >
                      {cartItemCount > 9 ? '9+' : cartItemCount}
                    </motion.span>
                  )}
                </motion.button>
              </Link>

              {/* Mobile Menu Toggle */}
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="md:hidden text-white p-2"
              >
                {showMobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {/* Mobile Search */}
          <div className="md:hidden pb-3">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                placeholder="Search for products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 px-4 pr-12 rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="submit"
                className="absolute right-0 top-0 h-9 w-12 flex items-center justify-center bg-white"
              >
                <Search className="w-4 h-4 text-primary" />
              </button>
            </form>
          </div>
        </div>
      </motion.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {showMobileMenu && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween' }}
            className="fixed inset-y-0 right-0 w-64 bg-white shadow-xl z-50 md:hidden"
          >
            <div className="p-4">
              <nav className="space-y-2">
                <Link
                  href="/"
                  className="block py-2 px-3 hover:bg-background rounded"
                  onClick={() => setShowMobileMenu(false)}
                >
                  Home
                </Link>
                <Link
                  href="/categories"
                  className="block py-2 px-3 hover:bg-background rounded"
                  onClick={() => setShowMobileMenu(false)}
                >
                  Categories
                </Link>
                {isLoggedIn && (
                  <>
                    <Link
                      href="/orders"
                      className="block py-2 px-3 hover:bg-background rounded"
                      onClick={() => setShowMobileMenu(false)}
                    >
                      My Orders
                    </Link>
                    <Link
                      href="/wishlist"
                      className="block py-2 px-3 hover:bg-background rounded"
                      onClick={() => setShowMobileMenu(false)}
                    >
                      Wishlist
                    </Link>
                  </>
                )}
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
        <div className="flex items-center justify-around h-14">
          <Link href="/" className="flex flex-col items-center justify-center flex-1 py-2">
            <Search className="w-5 h-5 text-gray-600" />
            <span className="text-xs text-gray-600 mt-1">Home</span>
          </Link>
          <Link href="/categories" className="flex flex-col items-center justify-center flex-1 py-2">
            <Menu className="w-5 h-5 text-gray-600" />
            <span className="text-xs text-gray-600 mt-1">Categories</span>
          </Link>
          <Link href="/account" className="flex flex-col items-center justify-center flex-1 py-2">
            <User className="w-5 h-5 text-gray-600" />
            <span className="text-xs text-gray-600 mt-1">Account</span>
          </Link>
          <Link href="/cart" className="flex flex-col items-center justify-center flex-1 py-2 relative">
            <ShoppingCart className="w-5 h-5 text-gray-600" />
            <span className="text-xs text-gray-600 mt-1">Cart</span>
            {cartItemCount > 0 && (
              <span className="absolute top-1 right-1/4 bg-accent text-white text-xs font-bold rounded-full h-4 w-4 flex items-center justify-center">
                {cartItemCount > 9 ? '9+' : cartItemCount}
              </span>
            )}
          </Link>
        </div>
      </nav>
    </>
  )
}