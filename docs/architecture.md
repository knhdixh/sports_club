# Architecture Documentation

This document outlines the architectural decisions, directory structure, data flow, and multi-tenancy approach for the Sports Club Management Platform.

## Architecture Decision Records (ADRs)

### 1. Modular Monolith
**Decision:** We chose a modular monolith architecture over microservices.
**Reasoning:** For a startup or a small-to-medium sized team, microservices introduce unnecessary operational complexity (deployment, networking, distributed tracing). A modular monolith allows us to keep the codebase organized by feature domains (e.g., `auth`, `billing`, `members`) while maintaining the simplicity of a single deployment unit. If a specific domain requires independent scaling in the future, the clear boundaries make extraction easier.

### 2. Row Level Security (RLS)
**Decision:** We use Supabase's Row Level Security (RLS) for authorization.
**Reasoning:** RLS pushes authorization logic down to the database layer. This ensures that regardless of how the database is accessed (API, Server Actions, direct query), the security rules are always enforced. It prevents accidental data leaks due to missing checks in the application code and simplifies multi-tenant data isolation.

### 3. NextAuth v5 + Supabase
**Decision:** We use NextAuth v5 (Auth.js) for session management and Supabase for the database.
**Reasoning:** NextAuth provides a robust, standard way to handle authentication in Next.js applications, supporting various providers (OAuth, Email, Credentials). By integrating it with Supabase via the `@auth/supabase-adapter`, we get the best of both worlds: NextAuth's seamless Next.js integration and Supabase's powerful database and RLS capabilities.

### 4. Stripe Standard Integration
**Decision:** We use Stripe Standard Connect and Checkout for payments.
**Reasoning:** Stripe provides a secure, compliant, and developer-friendly way to handle payments. Using Standard Connect allows each sports club to have their own Stripe account, simplifying payouts and tax reporting. Stripe Checkout offloads the complexity of building secure payment forms and handling SCA (Strong Customer Authentication).

## Directory Structure

The project follows a feature-first directory structure:

```
sports_club/
├── app/                    # Next.js App Router (Pages, Layouts, API Routes)
│   ├── (auth)/             # Authentication routes
│   ├── (dashboard)/        # Club admin dashboard routes
│   ├── api/                # API endpoints
│   └── ...
├── src/
│   ├── components/         # Shared UI components (shadcn/ui)
│   ├── lib/                # Core utilities and shared logic
│   │   ├── audit.ts        # Audit logging
│   │   ├── rate-limit.ts   # Rate limiting
│   │   ├── supabase/       # Supabase clients
│   │   └── ...
│   └── modules/            # Feature modules (Modular Monolith)
│       ├── auth/           # Authentication logic
│       ├── billing/        # Stripe integration, subscriptions
│       ├── members/        # Member management
│       └── ...
├── supabase/
│   ├── migrations/         # Database schema and RLS policies
│   └── seed.sql            # Initial data for development
└── docs/                   # Documentation
```

## Data Flow

The application primarily uses Next.js Server Actions for data mutation and Server Components for data fetching.

1. **Client Interaction:** The user interacts with a React component in the browser.
2. **Server Action / API Route:** The component calls a Server Action or an API route.
3. **Authentication & Validation:** The server verifies the user's session (NextAuth) and validates the input data (Zod).
4. **Database Access:** The server uses the Supabase client to interact with the database. The client is initialized with the user's session token.
5. **Row Level Security (RLS):** PostgreSQL evaluates the RLS policies based on the user's session token (e.g., `auth.uid()`) and the requested operation.
6. **Response:** The database returns the allowed data or an error, which is then formatted and sent back to the client.

```mermaid
sequenceDiagram
    participant Client
    participant Next.js Server
    participant Supabase (PostgreSQL)

    Client->>Next.js Server: Call Server Action / API
    Next.js Server->>Next.js Server: Validate Session & Input
    Next.js Server->>Supabase (PostgreSQL): Query with Auth Token
    Supabase (PostgreSQL)->>Supabase (PostgreSQL): Enforce RLS Policies
    Supabase (PostgreSQL)-->>Next.js Server: Return Data / Error
    Next.js Server-->>Client: Return Result
```

## Multi-Tenancy

The platform supports multiple sports clubs (tenants) within a single database instance.

### Subdomain Routing
Each club can be accessed via a unique subdomain (e.g., `club-name.sportsclub.com`). Next.js middleware intercepts the request, extracts the subdomain, and attaches the corresponding `clubId` to the request context.

### RLS Pattern
Data isolation between clubs is enforced at the database level using RLS. Every table that belongs to a specific club has a `club_id` column.

A typical RLS policy looks like this:

```sql
CREATE POLICY "Users can view their club's data"
ON public.members
FOR SELECT
USING (
  club_id IN (
    SELECT club_id FROM public.user_roles WHERE user_id = auth.uid()
  )
);
```

This ensures that a user can only access data belonging to the club(s) they are associated with, preventing cross-tenant data leakage even if the application logic has a flaw.
