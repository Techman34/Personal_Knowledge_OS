# Personal Knowledge OS

A private, cloud-backed personal knowledge base for ingesting YouTube videos, articles, files, and notes, then turning them into summaries, key learnings, personal applications, and RAG-searchable chunks.

## Stack

- Next.js App Router
- Supabase Auth with Google sign-in
- Supabase Postgres + pgvector
- OpenAI Responses API for synthesis
- OpenAI embeddings for semantic search

## Local Setup

1. Create a Supabase project and enable Google Auth.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL`
   - `OPENAI_API_KEY`
4. Install and run:

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000`. If that port is already in use, run:

```bash
npm run dev -- --port 3007
```

Then set `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3007`.

## Google Auth Notes

In Google Cloud, add your local origin, for example `http://localhost:3000` and `http://127.0.0.1:3000`. In Supabase, configure the Google provider with the OAuth client ID and secret. Supabase's Google callback URL is shown on the provider setup page.
