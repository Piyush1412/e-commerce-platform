// Prisma Schema for Military-Grade E-commerce Platform
// Database: PostgreSQL with encryption for sensitive fields

generator client {
  provider = "prisma-client-js"
  previewFeatures = ["fullTextSearch"]
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// User Model with MFA and encryption support
model User {
  id                String    @id @default(cuid())
  email             String    @unique
  emailVerified     DateTime?
  
  // Encrypted fields (use application-level AES-256 encryption)
  encryptedPhone    String?   // Encrypted phone number
  encryptedName     String?   // Encrypted full name
  encryptedAddress  String?   // Encrypted default address
  
  // Authentication
  password          String    // Hashed with bcrypt/argon2
  mfaEnabled        Boolean   @default(false)
  mfaSecret         String?   // TOTP secret
  backupCodes       String[]  // Encrypted backup codes
  
  // Account status
  isActive          Boolean   @default(true)
  isVerified        Boolean   @default(false)
  role              UserRole  @default(CUSTOMER)
  
  // Security
  lastLogin         DateTime?
  lastPasswordChange DateTime?
  failedLoginAttempts Int     @default(0)
  lockedUntil       DateTime?
  
  // Relations
  sessions          Session[]
  orders            Order[]
  cart              Cart?
  wishlist          Wishlist[]
  reviews           Review[]
  addresses         Address[]
  
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
  
  @@index([email])
  @@map("users")
}

enum UserRole {
  CUSTOMER
  ADMIN
  VENDOR
  SUPPORT
}

// Session management for secure authentication
model Session {
  id           String   @id @default(cuid())
  userId       String
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  sessionToken String   @unique
  ipAddress    String?
  userAgent    String?
  expiresAt    DateTime
  createdAt    DateTime @default(now())
  
  @@index([userId])
  @@index([sessionToken])
  @@map("sessions")
}

// Product catalog
model Product {
  id              String   @id @default(cuid())
  sku             String   @unique
  name            String
  slug            String   @unique
  description     String   @db.Text
  shortDescription String?
  
  // Pricing
  mrp             Decimal  @db.Decimal(10, 2)
  price           Decimal  @db.Decimal(10, 2)
  discount        Int      @default(0) // Percentage
  
  // Inventory
  stock           Int      @default(0)
  lowStockThreshold Int    @default(10)
  
  // Media
  images          String[] // Array of image URLs
  thumbnail       String
  
  // Categorization
  categoryId      String
  category        Category @relation(fields: [categoryId], references: [id])
  brand           String?
  tags            String[]
  
  // Features
  specifications  Json?    // Product specs as JSON
  isFeatured      Boolean  @default(false)
  isAssured       Boolean  @default(false) // f-assured equivalent
  
  // SEO
  metaTitle       String?
  metaDescription String?
  
  // Ratings
  avgRating       Decimal? @db.Decimal(3, 2)
  totalReviews    Int      @default(0)
  
  // Relations
  cartItems       CartItem[]
  orderItems      OrderItem[]
  reviews         Review[]
  wishlistItems   Wishlist[]
  
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  @@index([categoryId])
  @@index([slug])
  @@index([isActive, isFeatured])
  @@map("products")
}

// Product categories
model Category {
  id          String     @id @default(cuid())
  name        String
  slug        String     @unique
  description String?
  icon        String?
  image       String?
  parentId    String?
  parent      Category?  @relation("CategoryHierarchy", fields: [parentId], references: [id])
  children    Category[] @relation("CategoryHierarchy")
  products    Product[]
  displayOrder Int       @default(0)
  isActive    Boolean    @default(true)
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
  
  @@index([parentId])
  @@index([slug])
  @@map("categories")
}

// Shopping cart
model Cart {
  id        String     @id @default(cuid())
  userId    String     @unique
  user      User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  items     CartItem[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt
  
  @@map("carts")
}

model CartItem {
  id        String   @id @default(cuid())
  cartId    String
  cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id])
  quantity  Int      @default(1)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@unique([cartId, productId])
  @@index([cartId])
  @@index([productId])
  @@map("cart_items")
}

// Wishlist
model Wishlist {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id])
  createdAt DateTime @default(now())
  
  @@unique([userId, productId])
  @@index([userId])
  @@map("wishlist")
}

// Orders
model Order {
  id              String      @id @default(cuid())
  orderNumber     String      @unique
  userId          String
  user            User        @relation(fields: [userId], references: [id])
  
  // Amounts
  subtotal        Decimal     @db.Decimal(10, 2)
  tax             Decimal     @db.Decimal(10, 2)
  shipping        Decimal     @db.Decimal(10, 2)
  discount        Decimal     @db.Decimal(10, 2) @default(0)
  total           Decimal     @db.Decimal(10, 2)
  
  // Status
  status          OrderStatus @default(PENDING)
  paymentStatus   PaymentStatus @default(PENDING)
  paymentMethod   String?
  
  // Shipping
  shippingAddressId String
  shippingAddress Address     @relation(fields: [shippingAddressId], references: [id])
  trackingNumber  String?
  
  // Items
  items           OrderItem[]
  
  // Timestamps
  paidAt          DateTime?
  shippedAt       DateTime?
  deliveredAt     DateTime?
  cancelledAt     DateTime?
  
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  
  @@index([userId])
  @@index([orderNumber])
  @@index([status])
  @@map("orders")
}

enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
  REFUNDED
}

enum PaymentStatus {
  PENDING
  COMPLETED
  FAILED
  REFUNDED
}

model OrderItem {
  id        String   @id @default(cuid())
  orderId   String
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id])
  quantity  Int
  price     Decimal  @db.Decimal(10, 2) // Price at time of purchase
  createdAt DateTime @default(now())
  
  @@index([orderId])
  @@map("order_items")
}

// Addresses
model Address {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  // Encrypted address fields
  encryptedFullName String
  encryptedPhone    String
  encryptedLine1    String
  encryptedLine2    String?
  encryptedCity     String
  encryptedState    String
  encryptedPostal   String
  country           String   @default("IN")
  
  isDefault   Boolean  @default(false)
  type        AddressType @default(HOME)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  orders      Order[]
  
  @@index([userId])
  @@map("addresses")
}

enum AddressType {
  HOME
  WORK
  OTHER
}

// Product reviews
model Review {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  rating    Int      // 1-5
  title     String?
  comment   String   @db.Text
  isVerifiedPurchase Boolean @default(false)
  helpful   Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@unique([userId, productId])
  @@index([productId])
  @@map("reviews")
}

// Audit logs for security compliance
model AuditLog {
  id          String   @id @default(cuid())
  userId      String?
  action      String   // LOGIN, LOGOUT, PURCHASE, PASSWORD_CHANGE, etc.
  resource    String?  // Resource type affected
  resourceId  String?  // ID of affected resource
  ipAddress   String
  userAgent   String?
  metadata    Json?    // Additional context
  severity    LogSeverity @default(INFO)
  timestamp   DateTime @default(now())
  
  @@index([userId])
  @@index([action])
  @@index([timestamp])
  @@map("audit_logs")
}

enum LogSeverity {
  INFO
  WARNING
  ERROR
  CRITICAL
}