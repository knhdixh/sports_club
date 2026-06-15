# Sports Club Management Platform
> Modular SaaS for sports clubs

## Tech Stack
- Next.js 14
- Supabase
- NextAuth v5
- Stripe
- Resend
- shadcn/ui
- Tailwind CSS
- TypeScript

## Features
1. **Auth/Identity**
2. **Membership**
3. **Events/Courses**
4. **Attendance (QR)**
5. **Billing/Payments (Stripe)**
6. **Communication (Email)**
7. **Analytics**
8. **GDPR**
9. **Multi-tenancy**
10. **Role-based Access**

## Architecture
```text
src/
├── app/          Route groups: (public), (auth), (club)/[slug]
├── features/     10 feature modules
├── components/   Shared UI (shadcn)
├── lib/          Auth, Supabase, Stripe, Email, Tenant
├── middleware.ts i18n → tenant → supabase → auth
└── config/       Navigation config
```

## Getting Started

### Prerequisites
- Node/Bun
- Docker
- Supabase CLI

### Setup
1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd sports_club
   ```
2. Install dependencies:
   ```bash
   bun install
   ```
3. Set up environment variables:
   ```bash
   cp .env.example .env.local
   ```
   *Required variables include Supabase, NextAuth, Stripe, and Resend keys.*
4. Start local Supabase:
   ```bash
   supabase start
   ```
5. Run database migrations and seed:
   ```bash
   bun run db:migrate
   bun run db:seed
   ```
6. Start the development server:
   ```bash
   scripts/dev.sh
   # or
   bun run dev
   ```

## Demo Credentials
- **Admin:** admin@demo.test / password123
- **Coach:** coach@demo.test / password123
- **Member:** member@demo.test / password123
- **Parent:** parent@demo.test / password123
- **Supabase Studio:** [http://localhost:54323](http://localhost:54323)

## Testing
- **Unit tests:**
  ```bash
  bun test
  ```
- **E2E tests:**
  ```bash
  bunx playwright test
  ```
- **Manual test flows checklist:** Ensure to manually verify authentication, tenant routing, payment flows, and role-based access control.

## Troubleshooting
- **Port 3000 in use:** `scripts/dev.sh` handles this automatically.
- **Supabase not starting:** Check that Docker is running.
- **Build errors:** Run `bun run typecheck` and verify your `.env.local` configuration.

## Deployment
Deploy easily with Vercel and Supabase:
1. Link your project to Vercel.
2. Set up a Supabase project.
3. Configure the necessary environment variables in Vercel.
4. Deploy!

## License
MIT
