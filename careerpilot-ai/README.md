# CareerPilot AI

A full-stack, Gemini-powered mock interview coach for students. React/Vite provides the responsive UI; Express is the security boundary for Gemini; Supabase provides Auth, PostgreSQL, RLS, and Realtime.

## What is included

- Email registration, login, logout and onboarding
- Protected dashboard, interview setup, live Q&A, feedback, final report, history and seven-day plans
- Server-only Gemini calls with JSON output validation and friendly failures
- Token verification, ownership checks, answer-size limits, duplicate prevention and rate limits
- Supabase SQL migration with per-user RLS and Realtime publication

## Local setup

1. Create a Supabase project. In **SQL Editor**, run `supabase/migrations/202607220001_initial_schema.sql`.
2. Copy `client/.env.example` to `client/.env` and add your Project URL, anon key and API URL.
3. Copy `server/.env.example` to `server/.env`; add the same Supabase URL, anon key, **service role key**, Gemini key and `CLIENT_URL=http://localhost:5173`.
4. From this directory, run `npm install`, then `npm run dev`.
5. Open `http://localhost:5173`. Enable Email auth in Supabase (or disable email confirmation for local workshops).

## Gemini

Create an API key in Google AI Studio and set `GEMINI_API_KEY` only in `server/.env`. The browser never receives it. The backend uses `gemini-2.0-flash`; change the model in `server/src/server.ts` if your account requires a different available Gemini model.

## Deploy

Deploy `client` as a static Vite site and `server` as a Node service. Set all environment variables in the hosting provider, set `CLIENT_URL` to the deployed web URL, and set `VITE_API_BASE_URL` to the deployed API URL. Never deploy `.env` files or expose the Supabase service-role/Gemini keys.

## Verification

Run `npm run typecheck` and `npm run build`. Test registration, profile saving, an interview through report, study-plan generation, and confirm a second account cannot access another user's API resources.

## Note

Gemini and Supabase credentials are intentionally not included; the application becomes fully operational after the setup above.
