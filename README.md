This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open the local URL printed by the development server.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Test answers and grading

Student answer images are uploaded server-side to ImageKit. Set `IMAGEKIT_PRIVATE_KEY` in the server environment; `IMAGEKIT_URL_ENDPOINT` is optional when using a custom ImageKit URL endpoint. Never expose the private key to the browser.

`NVIDIA_API_KEY` is used for OCR with NVIDIA Nemotron 3.5 Super VL through NVIDIA's chat-completions API. `GROQ_API_KEY` is the primary key for AI features; `GROQ_API_KEY_1` through `GROQ_API_KEY_6` are tried in order when a key receives a rate-limit response. Objective questions and configured short answers are marked automatically. Long-answer marks remain pending until the test creator enters and saves the official grade in that test's workspace at `/test/dashboard/[testId]`.

When all marks are final, Cosmos emails the student's verified account address. Configure `EMAIL_USER` and `EMAIL_PASS` with the sending Gmail account and its app password. Set `APP_URL` to the deployed site URL so the result email links back to the right dashboard. Email delivery failures are reported in the teacher grading workspace and do not undo saved marks.

The `/test/dashboard` overview shows a student's own results and the tests they created. Opening a created test provides class-level analytics, submissions, pending grading, student questions and replies, and a teacher assistant. Student results are private to the student and the creator of the corresponding test; class comparisons are anonymous and hidden for groups smaller than three.

## Database setup

The test, results, course, and to-do data use Neon Postgres through Prisma. Set `DATABASE_URL` to Neon's pooled URL and `DATABASE_URL_UNPOOLED` to its direct URL for schema changes. `npm run db:generate` creates the Prisma client. Apply schema changes through reviewed Prisma migrations; do not run `db push` against a database containing data you need to preserve.

Account, session, group, and social data still use the existing MongoDB models and require `MONGODB_URI`. This setup does not copy or alter that data. Those features need a separate schema and application migration before MongoDB can be removed.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The repository includes `vercel.json`. Add the environment variables from `.env.example` in Vercel before deploying. Set `APP_URL` to the deployment's public origin if result emails should contain a direct link; otherwise Cosmos uses Vercel's generated project/deployment URL. The custom Socket.IO server in `server.ts` is for a persistent Node host and does not run as a Vercel serverless WebSocket service.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
