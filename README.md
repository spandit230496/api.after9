# 🌙 AFTER 9 - Production-Ready Backend API

Platform-Independent, High-Performance Node.js & Express REST + Real-time Socket.IO Backend for **AFTER 9** Night-Commerce.

Designed to serve:
1. **Customer Website** (Next.js / React)
2. **Customer Mobile App** (React Native / iOS / Android)
3. **Delivery Partner Mobile App**
4. **Admin Dashboard**

---

## 🛠️ Technology Stack

- **Runtime:** Node.js (ES Modules, pure JavaScript, async/await)
- **Framework:** Express.js 4.x
- **Database & ORM:** PostgreSQL 16 + Prisma ORM
- **Cache & Queues:** Redis 7 + BullMQ
- **Real-Time Engine:** Socket.IO 4.x (JWT Authenticated Rooms)
- **Authentication:** Phone OTP + JWT Access & Refresh Tokens + RBAC
- **Payments:** Razorpay + Cash on Delivery (COD) + Mock Gateway
- **Containerization:** Docker & Docker Compose

---

## 📁 Project Structure

```
backend/
├── prisma/
│   ├── schema.prisma       # Complete PostgreSQL database schema
│   └── seed.js             # Greater Noida service zones & midnight catalog seed
├── src/
│   ├── config/             # DB, Redis, Logger, and Environment configurations
│   ├── constants/          # Roles, OrderStatus, PaymentStatus, InspectionStatus
│   ├── events/             # App-level EventBus for decoupled notifications & tracking
│   ├── jobs/               # BullMQ background workers for order timeouts
│   ├── middleware/         # Auth, RBAC, Rate Limiting, Idempotency, Validation, Error Handling
│   ├── modules/
│   │   ├── admin/          # Metrics, catalog management, rider dispatch
│   │   ├── addresses/      # User address management
│   │   ├── auth/           # Phone OTP, JWT tokens, logout
│   │   ├── cart/           # Cart calculations, discounts, delivery fees
│   │   ├── categories/     # Category catalog
│   │   ├── delivery/       # Delivery partner workflows & GPS telemetry
│   │   ├── devices/        # Push notification tokens (Android, iOS, Web)
│   │   ├── inspection/     # Open-Box delivery item acceptance & instant returns
│   │   ├── inventory/      # Stock locking and reservation
│   │   ├── notifications/  # Push notification dispatcher
│   │   ├── orders/         # Checkout, order state machine, idempotency
│   │   ├── payments/       # Razorpay orders, webhooks, verification
│   │   ├── products/       # Products, search, filters, night drops
│   │   ├── returns/        # Return tracking & logs
│   │   ├── service-zones/  # Greater Noida coordinates & night-hour serviceability
│   │   ├── uploads/        # File upload handler & storage provider
│   │   └── users/          # Profile management
│   ├── sockets/            # Socket.IO server & live room dispatchers
│   ├── utils/              # API responses, errors, geo distance, operating hours
│   ├── app.js              # Express app initialization
│   └── server.js           # Server bootstrap & WebSocket runner
├── tests/                  # Test suite
├── Dockerfile              # Docker container setup
├── docker-compose.yml      # PostgreSQL + Redis + API
├── package.json
└── .env.example
```

---

## 🚀 Getting Started

### 1. Environment Setup

Copy `.env.example` to `.env` and configure your credentials:

```bash
cp .env.example .env
```

### 2. Using Docker Compose (Recommended)

Start PostgreSQL, Redis, and Backend API with one command:

```bash
docker-compose up -d
```

### 3. Local Development

```bash
# Install dependencies
npm install

# Generate Prisma Client
npx prisma generate

# Push Database Schema to PostgreSQL
npx prisma db push

# Seed Database (Greater Noida Zones & Catalog)
node prisma/seed.js

# Start Development Server with Hot Reloading
npm run dev
```

---

## 📡 API Reference (`/api/v1`)

### Authentication & Users
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/auth/request-otp` | Request 6-digit OTP for phone login |
| `POST` | `/api/v1/auth/verify-otp` | Verify OTP & receive JWT access + refresh tokens |
| `POST` | `/api/v1/auth/refresh-token` | Obtain new access token via refresh token |
| `POST` | `/api/v1/auth/logout` | Revoke refresh token |
| `GET` | `/api/v1/users/me` | Fetch authenticated user profile |
| `PATCH`| `/api/v1/users/me` | Update name, email, avatar |

### Serviceability & Catalog
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/serviceability/check` | Check if coordinates fall inside active night zone |
| `GET` | `/api/v1/categories` | List all product categories |
| `GET` | `/api/v1/products` | List products with pagination, search & filters |
| `GET` | `/api/v1/products/search?q=chips` | Quick search products |
| `GET` | `/api/v1/products/:id` | Get product details & variant stock levels |

### Cart & Orders
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/cart` | View cart with subtotal, discounts & taxes |
| `POST` | `/api/v1/cart/items` | Add item variant to cart |
| `PATCH`| `/api/v1/cart/items/:itemId` | Update quantity |
| `DELETE`| `/api/v1/cart/items/:itemId`| Remove item |
| `POST` | `/api/v1/orders` | Place order (Supports `Idempotency-Key` header) |
| `GET` | `/api/v1/orders` | List user orders |
| `GET` | `/api/v1/orders/:id` | View order details |
| `POST` | `/api/v1/orders/:id/cancel` | Cancel order & release reserved stock |

### Open-Box Delivery Engine
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/orders/:orderId/inspection` | Get inspection items state |
| `POST` | `/api/v1/orders/:orderId/inspection/items/:itemId/accept` | Mark item accepted |
| `POST` | `/api/v1/orders/:orderId/inspection/items/:itemId/reject` | Reject item (DAMAGED, EXPIRED, etc.) & compute refund |
| `POST` | `/api/v1/orders/:orderId/inspection/complete` | Finalize inspection & trigger instant return |

### Delivery Partner App
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/delivery/orders` | List assigned orders |
| `POST` | `/api/v1/delivery/orders/:orderId/accept` | Accept delivery task |
| `POST` | `/api/v1/delivery/orders/:orderId/status` | Advance delivery status (`OUT_FOR_DELIVERY`, `ARRIVED`, `DELIVERED`) |
| `POST` | `/api/v1/delivery/location` | Stream rider GPS coordinates |

---

## ⚡ Socket.IO Real-Time Events

Connect with JWT in handshake auth:
```js
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  auth: { token: "YOUR_JWT_ACCESS_TOKEN" }
});

// Join Order Room for live tracking
socket.emit("join:order", "order-uuid-here");

// Listen for live updates
socket.on("ORDER_CONFIRMED", (data) => console.log("Order confirmed:", data));
socket.on("RIDER_ASSIGNED", (data) => console.log("Rider assigned:", data));
socket.on("RIDER_LOCATION_UPDATED", (loc) => console.log("Rider GPS:", loc));
socket.on("DELIVERY_ARRIVED", (data) => console.log("Rider at doorstep:", data));
socket.on("INSPECTION_COMPLETED", (data) => console.log("Inspection done:", data));
```

---

## 🧪 Running Tests

```bash
npm test
```
