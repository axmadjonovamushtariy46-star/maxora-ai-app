# MAXORA AI

MAXORA AI is a public, multilingual AI chatbot web application built with React, TypeScript, Express, Google Gemini API (`@google/genai`), and Firebase Authentication + Cloud Firestore.

## Features

- **Real Google Gemini AI** via a secure server-side endpoint (`POST /api/chat`) using Server-Sent Events (SSE) streaming and stateless multi-turn context (`store: false`).
- **Uzbek (default) & English** localization across the entire interface, error messages, and AI system instruction.
- **Public Access + Real User Accounts**: Guests can chat immediately. Signed-in users authenticate with Firebase Auth (Google Sign-In) and get a profile modal plus privately isolated cloud chat history (create, rename, search, delete with confirmation).
- **Security & Reliability**:
  - `GEMINI_API_KEY` is read strictly on the server from `process.env.GEMINI_API_KEY` and never bundled into frontend code.
  - Strict `zod` request validation, `64kb` body limit, per-IP sliding-window rate limiting, and 45-second upstream timeouts.
  - Hardened Firestore security rules (`firestore.rules`) isolate every user's profile, conversations, and messages strictly under `/users/{userId}`.

## Environment Variables

Configure these environment variables on your server/hosting platform (never commit real secrets):

- `GEMINI_API_KEY` (required): Google Gemini API key used by `server.ts`. Free-tier keys work with `gemini-3.5-flash-lite` within provider rate limits; no credit card is assumed.
- `PORT` (optional): Server port (defaults to `3000`).
- `NODE_ENV`: Set to `production` when serving the built `dist/` bundle.

## Local Development & Deployment

```bash
# Install dependencies
npm install

# Run full-stack development server (Express + Vite middleware on port 3000)
npm run dev

# Build frontend production bundle
npm run build

# Type-check project
npm run lint

# Run production server (serves dist/ and /api/*)
NODE_ENV=production npm start
```

## Firebase Configuration Notes

- `firebase-applet-config.json` contains the public Firebase web client config (which identifies the project and is not a server secret).
- **Authentication**: Google Sign-In is configured automatically via Firebase Auth. If you also want Email/Password sign-up, enable the **Email/Password** provider in the Firebase Console under **Authentication → Sign-in method**.
- **Security Rules**: Review and re-deploy `firestore.rules` after any data model changes before broad public launch.
- **Rate Limiting**: The built-in rate limiter uses in-memory per-IP tracking. For multi-instance horizontal scaling, pair it with a shared store (e.g., Redis) or edge/CDN rate limiting.
