# Resume Repository

Internal web application for the recruitment team to upload, register, search, and manage candidate resumes. This repository currently contains Milestone 3: resume upload, text extraction, and review.

The product rules live in `resume-repository-technical-spec.md`. External account setup lives in `resume-repository-infrastructure-checklist.md`.

## Current status

Implemented:

- Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui
- Environment validation
- MongoDB connection and the `users` collection
- Auth.js Google sign-in
- Server-side allowlist and active-user checks
- Admin/recruiter bootstrap for allowlisted addresses
- Google Drive storage accounts with encrypted refresh tokens
- Admin storage settings, health checks, and pause/resume/disable
- Resumable upload sessions for PDF and DOCX, plus authenticated download of stored resumes
- Resume text extraction and an editable review screen at `/resumes/new`

Not implemented yet:

- Candidate registration, duplicate review, search, and interactions

Milestone 0 spikes (live Google OAuth, Drive resumable upload, and PDF/DOCX extraction on Vercel) have not been run. They need the credentials in the infrastructure checklist. This project does not invent those values.

## Local setup

Requirements:

- Node.js 24.15 or newer
- A MongoDB database, normally MongoDB Atlas database `resume_repository`
- A Google OAuth client for recruiter sign-in

```bash
npm install
copy .env.example .env.local
npm run bootstrap:users
npm run dev
```

Open `http://localhost:3000`.

### Google sign-in

In Google Cloud, create an OAuth client for the web application. This client is only for recruiter login. Drive storage uses a second OAuth client, described below.

Authorized redirect URI for local development:

```text
http://localhost:3000/api/auth/callback/google
```

Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` from that client. Generate `AUTH_SECRET` with:

```bash
openssl rand -base64 32
```

`AUTH_ALLOWED_EMAILS` is a comma-separated list of addresses that may sign in. An empty allowlist denies everyone. `AUTH_ADMIN_EMAILS` marks addresses that should be created as admins. An existing user's role is not overwritten by a later bootstrap or sign-in.

If the team uses Google Workspace, set `AUTH_GOOGLE_HOSTED_DOMAIN` to that domain. The server still checks the allowlist. For personal Gmail accounts, leave the hosted domain blank and rely on the allowlist.

`npm run bootstrap:users` creates missing allowlisted users. It does not reactivate a deactivated user and it does not change an existing role. The first successful sign-in also creates a missing allowlisted user, so bootstrap is optional once MongoDB and Google credentials are set.

Deactivate a person by setting `isActive` to `false` on their `users` document. Hiding a page is not authorization: protected pages load the user from MongoDB and reject inactive or non-allowlisted accounts.

## Environment variables

| Name | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string. Never commit it. |
| `MONGODB_DB_NAME` | Database name. Default in code: `resume_repository`. |
| `AUTH_SECRET` | Session encryption secret, at least 32 characters. |
| `AUTH_GOOGLE_ID` | Google OAuth client ID for recruiter sign-in. |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret for recruiter sign-in. |
| `AUTH_ALLOWED_EMAILS` | Comma-separated emails allowed to sign in. |
| `AUTH_ADMIN_EMAILS` | Comma-separated emails created as admins. |
| `AUTH_GOOGLE_HOSTED_DOMAIN` | Optional Workspace domain restriction. |
| `AUTH_URL` | Public origin used by Auth.js. |
| `APP_BASE_URL` | Same public origin, used by the application. |
| `GOOGLE_DRIVE_OAUTH_CLIENT_ID` | Drive OAuth client ID. Separate from recruiter sign-in. |
| `GOOGLE_DRIVE_OAUTH_CLIENT_SECRET` | Drive OAuth client secret. |
| `GOOGLE_DRIVE_OAUTH_REDIRECT_URI` | Exact Drive callback. Local: `http://localhost:3000/api/admin/storage-accounts/callback`. |
| `STORAGE_TOKEN_ENCRYPTION_KEY` | Base64-encoded 32-byte key for AES-256-GCM refresh tokens. |
| `STORAGE_TOKEN_ENCRYPTION_KEY_VERSION` | Key version stored with each token. Default `1`. |
| `MAX_RESUME_FILE_SIZE_BYTES` | Maximum resume size. Default 10 MB. |

## Scripts

```bash
npm run dev
npm run test
npm run typecheck
npm run lint
npm run bootstrap:users
npm run build
```

## Deployment notes

Target host is Vercel. Set the same environment variables for Preview and Production, with a distinct `AUTH_SECRET` and the matching Google redirect URI:

```text
https://<your-domain>/api/auth/callback/google
```

Vercel Functions have a documented default request body limit of 4.5 MB. Resume bytes are not posted through a normal route handler. `POST /api/resumes/upload-session` returns a one-time Drive resumable URL, and the browser uploads the file directly to Drive. That URL is not stored or written to logs.

Auth.js v5 is installed from `next-auth@beta` (`5.0.0-beta.32`) because the stable `next-auth` 4 release does not match the App Router setup required here. Next.js 16 calls the old middleware file `src/proxy.ts`. That proxy only checks the session cookie. Database authorization stays in server layouts and route handlers.

MongoDB Atlas free clusters have a hard storage limit (currently documented as 512 MB). Do not treat a free cluster as production capacity.

## Drive storage

Create a second Google OAuth client. Its authorized redirect URI must be exactly `GOOGLE_DRIVE_OAUTH_REDIRECT_URI`. The requested scope is `https://www.googleapis.com/auth/drive.file`, with offline access and consent so Google returns a refresh token.

Generate the encryption key with `openssl rand -base64 32`. The decoded value must be 32 bytes. To rotate it, set a new key, increase `STORAGE_TOKEN_ENCRYPTION_KEY_VERSION`, and connect each Drive account again. A token saved under an older version is marked as needing reconnect and is not decrypted with the new key.

New uploads use `GOOGLE_DRIVE_REFRESH_TOKEN` from the server environment. That value stays on the server. Signed-in users do not connect a Drive, and their Google accounts are not selected for storage. The credential is saved encrypted, then a health check uploads, reads, and deletes a small file before the account becomes active. An account at 85 percent of a known quota, or without the reserved 512 MB headroom, is not selected. A quota error pauses it. Disabling an account keeps its token so older files can still be downloaded.

`POST /api/resumes/{id}/complete` checks the Drive file, parses it, and leaves the upload ready for review. Registration creates the candidate and resume version, or attaches the file to an existing candidate after the recruiter chooses. Pending records expire after 24 hours until completion removes that expiry.

## Milestone map

1. Foundation — done
2. Storage accounts, encrypted tokens, upload sessions, authenticated download — done
3. Resume intake and deterministic parsing — done
4. Candidate registration, duplicate decisions, detail and edit — done
5. Search, interactions, and audit history — this codebase
6. Production readiness, including rate limits, backups, and recovery. Vercel hosting is deferred until the milestones are complete.
