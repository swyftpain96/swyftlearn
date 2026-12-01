# SwyftPain — Language & Code Mentorship

Next.js (App Router) landing page and mentorship inquiry app for spoken and programming languages, ready for deployment on Vercel.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables (Vercel & Local)

Configure these variables in `.env.local` locally or in **Vercel Project Settings → Environment Variables**:

- `MENTOR_EMAIL` — Destination email for mentorship inquiries (defaults to `nikolamatic225@gmail.com`)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` — SMTP relay credentials (e.g., `smtp.gmail.com` on port `465` with a Gmail App Password)
- `RESEND_API_KEY` — Optional Resend API key (takes priority if set)

See `.env.example` for reference.

## Deploying to Vercel

1. Push this repository to GitHub (never commit `.env` or `.env.local`).
2. Import the project in Vercel (framework preset: **Next.js**).
3. Add the environment variables above in Vercel Project Settings.
4. Deploy.
