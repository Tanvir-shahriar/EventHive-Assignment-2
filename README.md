# EventHive API

EventHive is a REST API for discovering community events and reserving tickets. Organizers manage their events and seat capacity, and signed-in users can book tickets and manage their bookings.

[Live API](https://eventhivea2-beta.vercel.app/) · [Browse live events](https://eventhivea2-beta.vercel.app/api/v1/events)

## Run locally

Requires Node.js 22 or 24, npm, and PostgreSQL 14 or later.

```sh
git clone https://github.com/Tanvir-shahriar/EventHive-Assignment-2.git
cd EventHive-Assignment-2
npm ci
cp .env.example .env
```

Create a PostgreSQL database and set the following in `.env`. The API initializes the schema on startup. [Environment template](.env.example)

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | A secret generated with `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Token lifetime, such as `7d` |
| `PORT` | Optional. Defaults to `3000` |

Run `npm run dev`, then open `http://localhost:3000/` for the health check. For the compiled app, run `npm run build` followed by `npm start`.

## API reference

Use `Content-Type: application/json` for JSON requests. Login returns a JWT in `data.token`. Send it as `Authorization: Bearer <token>` or `Authorization: <token>` on protected routes.

| Method | Endpoint | Access | Success |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/signup` | Public | `201` Account created |
| `POST` | `/api/v1/auth/login` | Public | `200` Token and user |
| `GET` | `/api/v1/events` | Public | `200` Event list, newest first |
| `GET` | `/api/v1/events/:id` | Public | `200` Event and organizer |
| `POST` | `/api/v1/events` | Organizer | `201` Event created |
| `PATCH` | `/api/v1/events/:id` | Event organizer | `200` Event updated |
| `DELETE` | `/api/v1/events/:id` | Event organizer | `200` with `data: null` |
| `POST` | `/api/v1/bookings` | Signed-in user | `201` Booking confirmed |
| `GET` | `/api/v1/bookings` | Signed-in user | `200` Own booking history |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Booking owner | `200` Booking cancelled |

**Request fields**

- Signup takes `name`, `email`, `password`, and an optional `role` (`attendee` by default or `organizer`). Login takes `email` and `password`.
- Event creation takes `title`, `description`, `category`, `date` (ISO 8601), `location`, `total_seats`, and `price`. To update an event, send at least one of those fields.
- To book tickets, send `event_id` and `tickets_booked`. To cancel, use the booking ID in the URL.

Successful responses include `success`, `message`, and `data`. Errors include `success: false` and a `message`, with an `errors` array for event and booking field validation.

The API returns `400` for invalid input, `401` for missing or invalid credentials, `403` for insufficient permissions, `404` for missing resources, and `409` for conflicts.

## Booking rules

- Users can book or cancel before an event starts. Organizers cannot book their own events.
- Booking reduces availability, and cancellation restores it. Capacity changes account for confirmed bookings.
- Existing bookings keep their original total. Events with confirmed bookings cannot be deleted.

## Stack and deployment

TypeScript, Express 5, PostgreSQL, JWT, and bcrypt. The API uses parameterized SQL and transactions to manage seat inventory. The Vercel deployment uses `DATABASE_URL`, `JWT_SECRET`, and `JWT_EXPIRES_IN`. [Vercel configuration](vercel.json)

**Interview video** — .
1.JWT Authentication Flow - https://drive.google.com/file/d/1Gf0aWsAds5akKatl9wS6basx-Zvmptdf/view?usp=drive_link
2.Centralized Error Handling -  https://drive.google.com/file/d/1GHcIKInLxiGoYIzCWjWpjtx_ZjQjCGcC/view?usp=drive_link
