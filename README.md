# ◈ CollabBoard

> **Real-time collaborative whiteboard and notes app** — React + Vite · Express · MongoDB · Socket.io · Stripe · PayPal · OAuth

[![License: MIT](https://img.shields.io/badge/License-MIT-purple.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-blue.svg)](https://reactjs.org)

---

## ✨ Features

| Category | Details |
|---|---|
| **Real-time Canvas** | Multi-user cursors, Fabric.js drawing, shapes, sticky notes, freehand pen, zoom/pan, undo/redo |
| **Auth** | Email/password, Google, Facebook, X (Twitter) OAuth, Phone OTP, Magic link, 2FA (TOTP) |
| **Notes** | Markdown editor with live preview, tags, folders, full-text search |
| **Teams** | Invite by email, roles (Owner/Admin/Editor/Viewer), team boards |
| **Payments** | Stripe card checkout + PayPal, Free/Pro/Team plans, invoice history |
| **Email** | Resend transactional emails — 11 branded templates (verify, welcome, receipt, etc.) |
| **Admin Panel** | Users, boards, subscriptions, analytics charts, audit log |
| **Security** | JWT + refresh tokens, bcrypt, rate limiting, CORS, Helmet, 2FA, account lockout |

---

## 🗂️ Project Structure

```
collabboard/
├── client/                 # React 18 + Vite frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components & layouts
│   │   ├── pages/          # Route-level pages
│   │   │   ├── public/     # Landing, Pricing, About, Contact, etc.
│   │   │   ├── auth/       # Login, Register, OAuth, OTP, etc.
│   │   │   ├── dashboard/  # User dashboard (boards, notes, billing)
│   │   │   ├── admin/      # Admin panel pages
│   │   │   └── checkout/   # Stripe/PayPal checkout flow
│   │   ├── hooks/          # Custom React hooks (useSocket, etc.)
│   │   ├── store/          # Zustand state stores
│   │   ├── lib/            # Axios API instance
│   │   └── styles/         # Tailwind globals
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── server/                 # Express + Node.js backend
│   └── src/
│       ├── config/         # DB, Passport, Logger
│       ├── controllers/    # (optional thin controllers)
│       ├── middleware/      # auth, validate, rateLimiter
│       ├── models/         # User, Board, Note, Team, Payment, AuditLog
│       ├── routes/         # auth, boards, notes, teams, payments, admin
│       ├── services/       # email (Resend), sms (Twilio)
│       ├── socket/         # Socket.io real-time engine
│       └── utils/          # seed.js
│
├── shared/
│   └── constants/          # Shared enums, socket events, plan limits
│
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## 🚀 Quick Start (Local Dev)

### Prerequisites
- Node.js 20+
- MongoDB 7+ (local or Atlas)
- npm or yarn

### 1. Clone & Install

```bash
git clone https://github.com/your-org/collabboard.git
cd collabboard

# Install server deps
cd server && npm install

# Install client deps
cd ../client && npm install
```

### 2. Configure Environment

```bash
# Copy env template
cp .env.example .env

# Fill in ALL required values — see .env.example for descriptions
```

**Minimum required for local dev:**
```env
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/collabboard
JWT_SECRET=your_32_char_secret_here
REFRESH_TOKEN_SECRET=another_32_char_secret
SESSION_SECRET=session_32_char_secret
CLIENT_URL=http://localhost:5173
RESEND_API_KEY=re_your_key         # Get at resend.com (free tier)
```

### 3. Seed the Database

```bash
cd server
npm run seed
```

This creates:
- **Admin**: `admin@collabboard.app` / `Admin@123456`
- **Demo**: `demo@collabboard.app` / `Demo@123456`
- Sample boards and templates

### 4. Start Development Servers

```bash
# Terminal 1 — Backend (port 5000)
cd server && npm run dev

# Terminal 2 — Frontend (port 5173)
cd client && npm run dev
```

Open **http://localhost:5173**

---

## 🐳 Docker (All-in-one)

```bash
# Copy env
cp .env.example .env
# Fill in .env

# Start everything
docker-compose up --build
```

Services:
- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:5000
- **MongoDB**: localhost:27017
- **Redis**: localhost:6379

---

## 🔑 OAuth Setup

### Google
1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create OAuth 2.0 Client ID
3. Authorized redirect URI: `http://localhost:5000/api/auth/google/callback`
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`

### Facebook
1. Go to [developers.facebook.com](https://developers.facebook.com)
2. Create App → Facebook Login
3. Valid OAuth Redirect URI: `http://localhost:5000/api/auth/facebook/callback`
4. Set `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET`

### X (Twitter)
1. Go to [developer.twitter.com](https://developer.twitter.com)
2. Create Project & App (enable OAuth 1.0a)
3. Callback URL: `http://localhost:5000/api/auth/twitter/callback`
4. Set `TWITTER_API_KEY` and `TWITTER_API_SECRET`

---

## 💳 Payments Setup

### Stripe
1. Sign up at [stripe.com](https://stripe.com) (free test mode)
2. Get keys from Dashboard → Developers → API keys
3. Create Products & Prices for Pro and Team plans
4. Set price IDs as `STRIPE_PRO_PRICE_ID` and `STRIPE_TEAM_PRICE_ID`
5. Set up webhook at `https://yoursite.com/api/payments/webhooks/stripe`
   - Events: `checkout.session.completed`, `customer.subscription.deleted`, `invoice.payment_failed`
6. Set `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`

### PayPal
1. Go to [developer.paypal.com](https://developer.paypal.com)
2. Create Sandbox app
3. Set `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET`
4. Set `PAYPAL_MODE=sandbox` for dev, `live` for production

---

## 📧 Email Setup (Resend)

1. Sign up at [resend.com](https://resend.com) — free tier: 100 emails/day
2. Verify your domain (or use the sandbox)
3. Create API key
4. Set `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`

Email templates included:
- Welcome · Email verification · Password reset · Login alert
- Magic link · Payment receipt · Subscription events
- Team invites · Board sharing · Account deletion

---

## 📱 Phone OTP (Twilio)

1. Sign up at [twilio.com](https://twilio.com) (free trial)
2. Get Account SID, Auth Token, and a phone number
3. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`

> **Dev shortcut**: In `NODE_ENV=development`, OTPs are logged to console instead of sent.

---

## 🗄️ MongoDB Atlas

1. Create free cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
2. Create database user
3. Whitelist IP (use `0.0.0.0/0` for dev)
4. Get connection string and set `MONGO_URI`

---

## 🚢 Deployment

### Frontend → Vercel
```bash
cd client
npm run build
# Deploy /dist to Vercel
# Set env vars in Vercel dashboard (VITE_*)
```

### Backend → Railway / Render
```bash
# Push server/ to GitHub
# Connect repo to Railway/Render
# Set all env vars in platform dashboard
# Railway auto-detects package.json and runs npm start
```

### Environment Variables (Production)
- Set `NODE_ENV=production`
- Set `CLIENT_URL` to your Vercel frontend URL
- Update OAuth callback URLs to your production domain
- Switch Stripe to live keys, PayPal to live mode
- Use MongoDB Atlas connection string

---

## 🔒 Security Features

| Feature | Implementation |
|---|---|
| Password hashing | bcryptjs (12 salt rounds) |
| JWT auth | Access token (15min) + Refresh token (7 days, httpOnly cookie) |
| Account lockout | 5 failed attempts → 15min lock |
| Rate limiting | Auth: 5/15min · Contact: 3/hr · API: 100/15min |
| Input validation | express-validator on all endpoints |
| NoSQL injection | express-mongo-sanitize |
| XSS protection | xss-clean middleware |
| HTTP headers | Helmet.js |
| CORS | Whitelist with credentials |
| 2FA | TOTP via speakeasy + QR code |
| File uploads | Type whitelist + 10MB max size |
| Audit logging | All admin actions logged to MongoDB |

---

## 🧩 API Reference

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Register with email/password |
| POST | `/api/auth/login` | Login (supports 2FA) |
| POST | `/api/auth/logout` | Logout + clear cookies |
| POST | `/api/auth/refresh-token` | Refresh access token |
| POST | `/api/auth/forgot-password` | Send reset email |
| POST | `/api/auth/reset-password/:token` | Set new password |
| GET | `/api/auth/verify-email/:token` | Verify email address |
| POST | `/api/auth/magic-link` | Request magic link |
| GET | `/api/auth/magic-link/:token` | Verify magic link |
| POST | `/api/auth/otp/send` | Send phone OTP |
| POST | `/api/auth/otp/verify` | Verify phone OTP |
| POST | `/api/auth/2fa/setup` | Setup 2FA |
| POST | `/api/auth/2fa/enable` | Enable 2FA |
| GET | `/api/auth/google` | Google OAuth redirect |
| GET | `/api/auth/facebook` | Facebook OAuth redirect |
| GET | `/api/auth/twitter` | Twitter OAuth redirect |

### Boards
| Method | Path | Description |
|---|---|---|
| GET | `/api/boards` | List all user boards |
| POST | `/api/boards` | Create new board |
| GET | `/api/boards/:id` | Get board details |
| PATCH | `/api/boards/:id` | Update board metadata |
| PUT | `/api/boards/:id/canvas` | Save canvas state |
| DELETE | `/api/boards/:id` | Soft delete board |
| POST | `/api/boards/:id/collaborators` | Add collaborator |
| DELETE | `/api/boards/:id/collaborators/:userId` | Remove collaborator |
| POST | `/api/boards/:id/share` | Generate share token |
| POST | `/api/boards/:id/star` | Star/unstar board |
| GET | `/api/boards/public/:shareToken` | View public board |
| GET | `/api/boards/templates/all` | List templates |
| POST | `/api/boards/:id/fork` | Fork a template |

### Payments
| Method | Path | Description |
|---|---|---|
| POST | `/api/payments/create-checkout-session` | Stripe checkout |
| POST | `/api/payments/webhooks/stripe` | Stripe webhook |
| GET | `/api/payments/invoices` | Invoice history |
| POST | `/api/payments/cancel-subscription` | Cancel subscription |
| POST | `/api/payments/paypal/create-order` | PayPal order |
| POST | `/api/payments/paypal/capture-order` | Capture PayPal |

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
Built with ❤️ by the CollabBoard team · <a href="https://collabboard.app">collabboard.app</a>
</div>
