# API Documentation

This document lists the available API endpoints in the Sports Club Management Platform.

Most endpoints are protected and require authentication. The platform uses NextAuth for session management. For API access outside of the browser, a valid session token must be provided.

## Authentication (`/api/auth`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth.js endpoints for login, logout, and session management. | No |

## Clubs (`/api/clubs`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs` | GET | List clubs the user has access to. | Yes |
| `/api/clubs` | POST | Create a new club. | Yes |
| `/api/clubs/[clubId]` | GET | Get club details. | Yes |
| `/api/clubs/[clubId]` | PATCH | Update club details. | Yes (Admin) |
| `/api/clubs/check-subdomain` | GET | Check if a subdomain is available. | Yes |

## Members (`/api/clubs/[clubId]/members`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/members` | GET | List members of a club. | Yes |
| `/api/clubs/[clubId]/members` | POST | Add a new member. | Yes (Admin) |
| `/api/clubs/[clubId]/members/[memberId]` | GET | Get member details. | Yes |
| `/api/clubs/[clubId]/members/[memberId]` | PATCH | Update member details. | Yes (Admin) |
| `/api/clubs/[clubId]/members/[memberId]` | DELETE | Remove a member. | Yes (Admin) |
| `/api/clubs/[clubId]/members/import` | POST | Bulk import members via CSV. | Yes (Admin) |

## Events & Calendar (`/api/clubs/[clubId]/events`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/events` | GET | List events for a club. | Yes |
| `/api/clubs/[clubId]/events` | POST | Create a new event. | Yes (Admin) |
| `/api/clubs/[clubId]/events/[eventId]` | GET | Get event details. | Yes |
| `/api/clubs/[clubId]/events/[eventId]` | PATCH | Update an event. | Yes (Admin) |
| `/api/clubs/[clubId]/events/[eventId]` | DELETE | Delete an event. | Yes (Admin) |
| `/api/clubs/[clubId]/events/[eventId]/register` | POST | Register for an event. | Yes |
| `/api/clubs/[clubId]/calendar` | GET | Get calendar data (events, courses). | Yes |

## Courses (`/api/clubs/[clubId]/courses`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/courses` | GET | List courses. | Yes |
| `/api/clubs/[clubId]/courses` | POST | Create a new course. | Yes (Admin) |
| `/api/clubs/[clubId]/courses/[courseId]` | GET | Get course details. | Yes |
| `/api/clubs/[clubId]/courses/[courseId]` | PATCH | Update a course. | Yes (Admin) |
| `/api/clubs/[clubId]/courses/[courseId]` | DELETE | Delete a course. | Yes (Admin) |

## Attendance (`/api/clubs/[clubId]/attendance`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/attendance/sessions` | GET | List attendance sessions. | Yes |
| `/api/clubs/[clubId]/attendance/sessions` | POST | Create an attendance session. | Yes (Admin/Coach) |
| `/api/clubs/[clubId]/attendance/sessions/[sessionId]` | GET | Get session details. | Yes |
| `/api/clubs/[clubId]/attendance/sessions/[sessionId]` | PATCH | Update session/attendance records. | Yes (Admin/Coach) |

## Billing & Invoices (`/api/clubs/[clubId]/invoices`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/invoices` | GET | List invoices. | Yes |
| `/api/clubs/[clubId]/invoices` | POST | Create an invoice. | Yes (Admin) |
| `/api/clubs/[clubId]/invoices/[invoiceId]` | GET | Get invoice details. | Yes |
| `/api/clubs/[clubId]/invoices/[invoiceId]` | PATCH | Update an invoice. | Yes (Admin) |

## Announcements (`/api/clubs/[clubId]/announcements`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/announcements` | GET | List announcements. | Yes |
| `/api/clubs/[clubId]/announcements` | POST | Create an announcement. | Yes (Admin) |
| `/api/clubs/[clubId]/announcements/[announcementId]` | GET | Get announcement details. | Yes |
| `/api/clubs/[clubId]/announcements/[announcementId]` | PATCH | Update an announcement. | Yes (Admin) |
| `/api/clubs/[clubId]/announcements/[announcementId]` | DELETE | Delete an announcement. | Yes (Admin) |

## Analytics (`/api/clubs/[clubId]/analytics`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/clubs/[clubId]/analytics` | GET | Get club analytics data (members, revenue, etc.). | Yes (Admin) |

## GDPR & Privacy (`/api/gdpr`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/gdpr/consent` | POST | Update user consent preferences. | Yes |
| `/api/gdpr/export/[memberId]` | GET | Export member data (Right to Access). | Yes |
| `/api/gdpr/delete/[memberId]` | DELETE | Delete member data (Right to be Forgotten). | Yes |

## Webhooks & Cron (`/api/webhooks`, `/api/cron`)

| Endpoint | Method | Description | Auth Required |
|----------|--------|-------------|---------------|
| `/api/webhooks/stripe` | POST | Stripe webhook handler. | No (Stripe Signature) |
| `/api/cron/process-charges` | GET/POST | Cron job to process recurring charges. | No (Cron Secret) |

## Example Response Format

Most API endpoints return JSON responses in the following format:

**Success (200 OK):**
```json
{
  "data": {
    "id": "123",
    "name": "John Doe",
    "email": "john@example.com"
  }
}
```

**Error (400 Bad Request / 500 Internal Server Error):**
```json
{
  "error": "Invalid input data",
  "details": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```
