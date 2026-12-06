# TDO — HR Master Portal

Enterprise workforce management portal featuring employee directories, attendance & shift clocking, leave approvals, payroll processing, recruitment ATS, and an HR concierge assistant.

## Run Locally

**Prerequisites:** Node.js 24 and PostgreSQL

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` (see `.env.example` for required keys).
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Deploy to Vercel

1. Push the project to GitHub and give the Vercel GitHub App access to that repository. Import the repository with the project root set to this folder. `vercel.json` selects the Vite preset, builds the frontend, and deploys the Express API as a Node.js function.
2. Add `DATABASE_URL` (hosted PostgreSQL connection string, including the provider's TLS settings) and `JWT_SECRET` (a strong random value) in the Vercel environment. Add `GEMINI_API_KEY` to enable Gemini features. Use a separate database for previews that need persistent data.
3. Initialize a new database from a trusted terminal with `DATABASE_URL` set. Run `npx drizzle-kit push --config=src/db/drizzle.config.ts` and review the schema changes before confirming.
4. For Google sign-in, enable the Google provider in the configured Firebase project and add the deployed domain under **Authentication ? Settings ? Authorized domains**. Provision each user's Firebase UID in the PostgreSQL `users` table with their email and role, and link their employee record via `employees.user_id` where applicable. Hosted sign-in requires a provisioned user. Use an empty or reviewed database so local demo credentials cannot carry over.
5. Verify the login page and `/api/health`, then sign in as a provisioned user to verify database-backed features.

The Vercel deployment uses PostgreSQL for persistent data. Local development can use the JSON fallback and demo controls.
