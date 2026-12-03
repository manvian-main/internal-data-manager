# Resume Repository --- Infrastructure Procurement & Setup Checklist

**Purpose:** Prepare the external services and credentials required to
run the internal Resume Repository MVP.

## 1. Accounts and ownership

-   [ ] Decide the company-owned email identity that will own the
    application and its infrastructure.
-   [ ] Create/use a company-controlled Google Cloud project.
-   [ ] Create/use a company-controlled MongoDB Atlas
    organization/project.
-   [ ] Create/use a company-controlled Vercel team/project.
-   [ ] Ensure at least two trusted administrators can recover critical
    accounts.
-   [ ] Enable MFA on all infrastructure and Google storage accounts.
-   [ ] Store recovery codes in the company's approved password manager.
-   [ ] Do not make a departing employee's personal Gmail account the
    sole owner of candidate files.

## 2. MongoDB Atlas

### Procurement and setup

-   [ ] Create MongoDB Atlas organization.
-   [ ] Create a project named for the Resume Repository environment.
-   [ ] Select a region close to the Vercel deployment region and
    recruitment team, subject to availability and data-location
    requirements.
-   [ ] Create a development cluster.
-   [ ] Evaluate Free tier for development/prototype only.
-   [ ] Confirm current storage, connection, backup, network, and
    feature limits before relying on a free tier.
-   [ ] Create a dedicated database user with least-privilege
    permissions.
-   [ ] Configure network access. Prefer appropriate private networking
    where supported; if using public access, restrict access as tightly
    as the hosting setup permits.
-   [ ] Create database `resume_repository`.
-   [ ] Configure collections and indexes through application
    migrations/bootstrap scripts.
-   [ ] Configure a backup/export procedure before production use.
-   [ ] Record the MongoDB connection URI in the password manager and
    Vercel environment variables.
-   [ ] Never commit the URI to Git.

### Database environment variables

-   [ ] `MONGODB_URI`
-   [ ] `MONGODB_DB_NAME`

### Important capacity note

Atlas Free clusters have a hard storage limit; writes can fail when the
limit is reached. The current official documentation describes Free
clusters as having a 512 MB storage limit. Include indexes and growth
headroom in capacity planning. Upgrade before production data approaches
the hard limit.

Official references: - https://www.mongodb.com/docs/atlas/ -
https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/ -
https://www.mongodb.com/docs/atlas/reference/faq/storage/

## 3. Vercel

### Procurement and setup

-   [ ] Create company-owned Vercel account/team.
-   [ ] Connect the application's Git repository.
-   [ ] Create separate Preview and Production environments.
-   [ ] Select a deployment region near MongoDB Atlas where possible.
-   [ ] Configure environment variables separately for Development,
    Preview, and Production.
-   [ ] Set production domain and HTTPS.
-   [ ] Restrict project/team access to authorized developers.
-   [ ] Review current Hobby/Pro terms and usage limits; choose a plan
    appropriate for internal business use.
-   [ ] Configure deployment protection for preview deployments if
    candidate data could be exposed.
-   [ ] Verify serverless function duration and request/response limits.
-   [ ] Add error monitoring and deployment notifications.

### Environment variables

-   [ ] `MONGODB_URI`
-   [ ] `MONGODB_DB_NAME`
-   [ ] `AUTH_SECRET`
-   [ ] Google login OAuth client ID/secret
-   [ ] Google Drive OAuth client ID/secret
-   [ ] `STORAGE_TOKEN_ENCRYPTION_KEY`
-   [ ] `STORAGE_TOKEN_ENCRYPTION_KEY_VERSION`
-   [ ] `APP_BASE_URL`
-   [ ] `AUTH_ALLOWED_EMAILS`
-   [ ] `MAX_RESUME_FILE_SIZE_BYTES`

### File-upload warning

Vercel Functions document a default 4.5 MB request/response payload
limit. Do not assume a Next.js Route Handler can receive arbitrarily
large resume files.

-   [ ] Prototype Google Drive resumable uploads.
-   [ ] Prefer a server-created resumable upload session with the
    browser uploading file bytes directly to Google Drive, if the
    browser/CORS flow works for the selected OAuth configuration.
-   [ ] Never send long-lived Google OAuth tokens to the browser.
-   [ ] Never log resumable session URLs.
-   [ ] If direct upload is not viable, choose a deliberate alternative
    upload path rather than silently routing large files through a
    function body.

Official references: - https://vercel.com/docs/functions/limitations -
https://vercel.com/docs/errors/function_payload_too_large -
https://vercel.com/docs/functions/configuring-functions/duration

## 4. Google Cloud project and Drive API

### Google Cloud setup

-   [ ] Create a Google Cloud project dedicated to the Resume
    Repository.
-   [ ] Configure project ownership and billing contact as appropriate.
-   [ ] Enable Google Drive API.
-   [ ] Configure OAuth consent screen.
-   [ ] Choose the correct audience:
    -   [ ] Internal, if the organization uses an eligible Google
        Workspace organization and all users are in that organization.
    -   [ ] External, if users/storage accounts are consumer Gmail
        accounts or outside the Workspace organization.
-   [ ] Add approved test users while in testing mode.
-   [ ] Review Google's current OAuth verification requirements for the
    exact scopes used.
-   [ ] Create OAuth client credentials for the web application.
-   [ ] Configure exact authorized redirect URIs for local, preview (if
    needed), and production.
-   [ ] Use the narrowest practical Drive scope. Evaluate `drive.file`
    for files created/opened by the app; verify that it supports the
    required folder and account-management workflow.
-   [ ] Do not request broad Drive access without a demonstrated
    requirement.
-   [ ] Configure consent-screen branding and support contact.
-   [ ] Store client secret in password manager and Vercel environment
    variables.

### Google Drive OAuth variables

-   [ ] `GOOGLE_DRIVE_OAUTH_CLIENT_ID`
-   [ ] `GOOGLE_DRIVE_OAUTH_CLIENT_SECRET`
-   [ ] `GOOGLE_DRIVE_OAUTH_REDIRECT_URI`

If Google sign-in and Drive storage-account connection need separate
OAuth clients/projects, configure separate variables and callbacks. The
login identity and the Drive storage owner are conceptually different
roles.

Official references: - https://console.cloud.google.com/ -
https://developers.google.com/workspace/drive/api/guides/about-sdk -
https://developers.google.com/identity/protocols/oauth2 -
https://developers.google.com/workspace/drive/api/guides/manage-uploads -
https://developers.google.com/workspace/drive/api/guides/quotas

## 5. Google Drive storage accounts

### Important architecture decision

The application must use a storage-account registry. Every resume record
must store both: - `storageAccountId`: the MongoDB ID of the connected
Drive account. - `driveFileId`: the exact file ID returned by Google
Drive.

This association is mandatory. Do not identify storage locations using
candidate email or by searching all Drive accounts.

### Initial account setup

-   [ ] Start with one company-controlled Google account for storage.
-   [ ] Enable MFA and configure recovery options.
-   [ ] Create the application's root folder, e.g. `Resume Repository`.
-   [ ] Connect the account through the admin-only OAuth flow.
-   [ ] Store the Google account email/subject and root folder ID in
    `storageAccounts`.
-   [ ] Encrypt and persist its OAuth refresh token.
-   [ ] Run an upload/read/delete test with a temporary file.
-   [ ] Verify the application can retrieve a resume through the
    authenticated backend.
-   [ ] Confirm the Drive files remain private.

### Additional storage accounts

Only add another account when there is a real capacity or operational
need.

For every additional account: - \[ \] Use an organization-controlled
account, not an employee's personal account. - \[ \] Enable MFA and
recovery. - \[ \] Connect through the admin-only OAuth flow. - \[ \]
Store its distinct account identity and root folder ID. - \[ \] Encrypt
its refresh token independently. - \[ \] Run a health check. - \[ \]
Configure a conservative capacity threshold/headroom. - \[ \] Confirm
the application can upload and download from that account. - \[ \]
Confirm a resume stored there can still be fetched after switching the
active upload account.

### Capacity and account selection

-   [ ] Track application-managed bytes per account.
-   [ ] Query Drive quota data where available.
-   [ ] Set a conservative threshold, e.g. pause new uploads at 85% of
    known capacity.
-   [ ] Pause accounts that require reauthentication or have upload
    failures.
-   [ ] Notify an admin when capacity is low or an account is unhealthy.
-   [ ] Use least-utilized or weighted round-robin selection among
    healthy accounts.
-   [ ] Never change the storage mapping of existing resumes when
    selecting a new account.
-   [ ] Keep historical storage-account records even after an account is
    disabled.

### Critical limitations of multiple free Gmail accounts

A standard personal Google Account has up to 15 GB shared across Gmail,
Google Drive, and Google Photos. It is not 15 GB reserved solely for
resumes.

Multiple consumer accounts are not a dependable unlimited storage
architecture. Account recovery, access revocation, quota changes,
account suspension, API quota limits, and OAuth consent requirements can
interrupt access. Do not rely on creating accounts indefinitely as the
company's long-term storage plan.

Use the multi-account registry as a temporary bridge. Compare the total
operational cost and reliability of managed storage such as Cloudflare
R2 or Amazon S3 before accumulating large volumes of candidate data.

Official references: -
https://support.google.com/accounts/answer/6374270 -
https://support.google.com/drive/answer/9312312 -
https://developers.google.com/workspace/drive/api/guides/quotas

## 6. Google Drive retrieval verification

Before launch, verify the complete retrieval path:

-   [ ] Resume metadata stores `storageAccountId`.
-   [ ] Resume metadata stores `driveFileId`.
-   [ ] Backend loads the correct storage account record.
-   [ ] Backend decrypts that account's refresh token.
-   [ ] Backend refreshes an expired access token.
-   [ ] Backend retrieves the exact Drive file using its file ID.
-   [ ] Backend streams file to an authenticated recruiter.
-   [ ] A recruiter without a valid session cannot download it.
-   [ ] A disabled storage account is not selected for new uploads.
-   [ ] Existing resumes remain mapped to their original account.
-   [ ] Revoked OAuth access produces a clear admin reauthentication
    warning.
-   [ ] A missing/deleted Drive file produces a clear error and audit
    event.
-   [ ] No resume is made public to avoid implementing authentication.

## 7. Authentication and internal access

-   [ ] Decide the exact allowed recruiter email domains or explicit
    email allowlist.
-   [ ] Configure Google sign-in.
-   [ ] Enforce allowlist/active-user validation on the server.
-   [ ] Seed the first admin account securely.
-   [ ] Add admin ability to activate/deactivate recruiters.
-   [ ] Verify `createdBy` and `updatedBy` are derived from the session.
-   [ ] Verify every API checks authentication and authorization.
-   [ ] Do not assume that an unlisted navigation link protects an API.

## 8. Domain, email and operational notifications

-   [ ] Choose an internal application domain/subdomain.
-   [ ] Configure DNS and HTTPS through Vercel.
-   [ ] Choose an admin notification email.
-   [ ] Decide how to alert on Drive account capacity, OAuth revocation,
    and failed uploads.
-   [ ] Do not send resume contents or sensitive candidate information
    in operational alerts.

## 9. Security and data governance

-   [ ] Use a company password manager for secrets and recovery codes.
-   [ ] Keep secrets out of Git and client-side bundles.
-   [ ] Encrypt Google refresh tokens at rest.
-   [ ] Plan encryption-key rotation.
-   [ ] Restrict access to candidate records to the recruitment team.
-   [ ] Keep Drive files private.
-   [ ] Define candidate data retention and deletion policy.
-   [ ] Define how to handle candidate requests for correction/deletion.
-   [ ] Define backup and restore process for MongoDB.
-   [ ] Define recovery process if a Google storage account becomes
    inaccessible.
-   [ ] Maintain an audit trail for candidate changes and resume
    downloads.
-   [ ] Confirm applicable privacy/data-protection obligations with the
    company.

## 10. Production go-live checklist

-   [ ] Production MongoDB database and credentials configured.
-   [ ] Production Vercel environment variables configured.
-   [ ] Google OAuth production redirect URI verified.
-   [ ] Drive API enabled in the correct Google Cloud project.
-   [ ] At least one healthy storage account connected.
-   [ ] Storage-account health check passes.
-   [ ] Upload of a small PDF passes.
-   [ ] Upload of a representative large resume passes.
-   [ ] DOCX parsing passes.
-   [ ] PDF parsing passes.
-   [ ] Image-only PDF gracefully falls back to manual entry.
-   [ ] Resume download works from the exact associated Drive account.
-   [ ] Duplicate detection and recruiter decision flow tested.
-   [ ] Candidate list filters and pagination tested.
-   [ ] Unauthorized access tests pass.
-   [ ] MongoDB backup/restore procedure tested.
-   [ ] OAuth revocation and account-full behavior tested.
-   [ ] Error monitoring and admin alerts enabled.
-   [ ] Internal recruiters briefed on data quality and duplicate
    review.

## 11. Procurement priority

### Must have before development

-   [ ] Git repository
-   [ ] MongoDB Atlas account/project
-   [ ] Vercel account/project
-   [ ] Google Cloud project
-   [ ] Google Drive API enabled
-   [ ] One company-controlled Google storage account
-   [ ] OAuth credentials for login and Drive connection
-   [ ] Password manager / secure secret storage

### Must have before production

-   [ ] Production domain
-   [ ] Production OAuth consent and redirect configuration
-   [ ] At least one verified Drive storage account
-   [ ] Encrypted refresh-token storage
-   [ ] MongoDB backup plan
-   [ ] Monitoring and admin notifications
-   [ ] Privacy, retention, and deletion process
-   [ ] Recovery access to all infrastructure accounts

### Defer until usage justifies it

-   [ ] Additional Drive storage accounts
-   [ ] Paid MongoDB tier
-   [ ] Paid Vercel plan (subject to business-use terms and actual
    needs)
-   [ ] Cloudflare R2 / S3 migration
-   [ ] OCR service
-   [ ] AI extraction API
-   [ ] Redis / background queue
-   [ ] Dedicated search engine

## 12. Useful official links

-   MongoDB Atlas: https://www.mongodb.com/atlas
-   MongoDB Atlas free-tier limits:
    https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/
-   Vercel: https://vercel.com/
-   Vercel function limits:
    https://vercel.com/docs/functions/limitations
-   Google Cloud Console: https://console.cloud.google.com/
-   Google Drive API: https://developers.google.com/workspace/drive/api
-   Google Drive resumable upload:
    https://developers.google.com/workspace/drive/api/guides/manage-uploads
-   Google Drive quotas:
    https://developers.google.com/workspace/drive/api/guides/quotas
-   Google account storage:
    https://support.google.com/accounts/answer/6374270
-   Cloudflare R2: https://developers.cloudflare.com/r2/
-   Amazon S3: https://aws.amazon.com/s3/
