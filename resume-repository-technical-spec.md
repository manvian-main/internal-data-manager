# Resume Repository --- Technical Specification

**Document type:** Cursor implementation brief\
**Product:** Internal Resume Repository\
**Version:** 1.0\
**Date:** 2 December 2026

## 1. Product summary

Build a small internal web application for the recruitment team to
upload, register, search, retrieve, and manage candidate resumes.

The application is a single Next.js full-stack codebase. Candidate
metadata is stored in MongoDB Atlas. Original resume files are stored in
Google Drive. The system uses deterministic/rule-based parsing to
prefill candidate fields after upload. Recruiters review and edit the
extracted values before creating the candidate record.

This is an internal tool, not a multi-tenant SaaS product.

### Primary goals

1.  Make resume intake fast: upload first, then review a prefilled form.
2.  Store candidate metadata in a searchable database.
3.  Store original resume files in Google Drive.
4.  Support multiple Google Drive storage accounts, with a reliable
    mapping from each resume to its exact Drive account and file ID.
5.  Let recruiters retrieve the correct resume without knowing which
    Drive account stores it.
6.  Record which authenticated recruiter created or updated each
    candidate.
7.  Detect possible duplicates without automatically merging people.

### Explicitly out of scope for MVP

-   LLM/AI-based resume extraction.
-   Semantic search or candidate recommendations.
-   Automated candidate ranking.
-   Email ingestion.
-   Multi-company tenancy.
-   Complex recruitment pipelines and interview scheduling.
-   Dedicated Python/NestJS services.
-   Redis/queues unless real workload proves they are needed.

## 2. Technology decisions

  -----------------------------------------------------------------------
  Layer                               Choice
  ----------------------------------- -----------------------------------
  Full-stack framework                Next.js App Router

  Language                            TypeScript

  UI                                  Tailwind CSS + shadcn/ui

  Forms                               React Hook Form

  Validation                          Zod

  Database                            MongoDB Atlas

  ODM                                 Mongoose

  Authentication                      Auth.js with Google OAuth,
                                      restricted to approved team
                                      accounts

  File storage                        Google Drive API

  PDF text extraction                 `pdfjs-dist` or a maintained
                                      server-compatible PDF text parser

  DOCX text extraction                `mammoth`

  Phone parsing                       `libphonenumber-js`

  File hashing                        Node.js `crypto` SHA-256

  Hosting                             Vercel

  Testing                             Vitest + Playwright
  -----------------------------------------------------------------------

Use the current stable compatible versions when implementing. Verify
package compatibility with the selected Next.js version, Node.js
runtime, and Vercel deployment before installing.

## 3. Architecture principles

-   One Next.js application; do not create a separate backend service.
-   Keep database access, Google Drive access, parsing, and business
    rules in server-only modules.
-   Never import server-only modules into Client Components.
-   Never expose MongoDB credentials, Google OAuth client secrets,
    refresh tokens, or encryption keys to the browser.
-   Use Server Components for read-heavy pages where appropriate.
-   Use Route Handlers for upload orchestration, downloads, and APIs.
-   Server Actions may be used for simple authenticated mutations, but
    use a consistent API boundary for the main candidate workflows.
-   Validate all incoming data on the server with Zod.
-   Derive `createdBy` and `updatedBy` from the authenticated session.
    Never trust these fields from the client.
-   Store original PDF/DOC/DOCX files; do not convert them into Google
    Docs.
-   Store Drive file IDs and storage-account references in MongoDB, not
    public Drive URLs.
-   Do not automatically merge candidate records.
-   Do not invent missing extracted values. Return `null`/empty values
    when uncertain.

## 4. Main user workflows

### 4.1 Authentication

1.  Recruiter opens the application.
2.  Recruiter signs in with Google.
3.  Server validates the authenticated email against an admin-managed
    allowlist or active `users` record.
4.  If authorized, create an application session.
5.  Record the authenticated user on every candidate creation, update,
    and interaction.

For a Google Workspace organization, prefer restricting OAuth to the
organization where possible. If using personal Gmail accounts, enforce
an explicit server-side email allowlist. Hiding UI routes is not
authorization.

### 4.2 Resume intake

1.  Recruiter opens **Add Resume**.
2.  The initial page is deliberately minimal: a central upload area.
3.  Recruiter selects a PDF, DOC, or DOCX file.
4.  Server validates extension, MIME type, file signature, and
    configured maximum file size.
5.  Server creates a pending upload record and selects an active Drive
    storage account.
6.  File is uploaded to that account's designated folder.
7.  Store the returned Drive file ID and exact storage-account ID.
8.  Extract text from the uploaded file (or from the same bytes during
    upload processing).
9.  Run deterministic extractors.
10. Return upload information and extracted fields to the client.
11. Open the candidate review drawer/side panel and prefill the same
    candidate form used for manual entry.
12. Recruiter edits and completes required fields.
13. Recruiter submits the final candidate registration.
14. Server validates the form, checks duplicate candidates, creates
    candidate/resume records, attributes the recruiter, and marks the
    pending upload complete.

If text extraction fails (for example, scanned/image-only PDF), preserve
the uploaded file and show the manual form with empty fields. Do not
block registration solely because parsing failed.

### 4.3 Candidate discovery

Recruiters can search and filter candidates by:

-   Name
-   Email
-   Phone
-   Current designation
-   Skills (AND/OR behavior)
-   Total experience range
-   Current location: city, state, country
-   Pincode
-   Current company
-   Previous company
-   Education qualification
-   Institution
-   Graduation year
-   Candidate source
-   Created date
-   Created by recruiter

Provide pagination, sorting, clear filters, and a candidate details
page.

### 4.4 Candidate details

Show:

-   Personal information
-   Current location
-   Professional information
-   Skills
-   Education entries
-   Resume files and versions
-   Interaction timeline
-   Created by / updated by
-   Created and updated timestamps

Actions:

-   View/download resume
-   Add a new resume version
-   Edit candidate metadata
-   Add interaction
-   View audit history where available

### 4.5 Interactions

Support a basic interaction timeline:

-   Phone call
-   Email
-   Interview
-   Message
-   Other

Each interaction contains date/time, subject, notes, outcome, and the
authenticated recruiter who recorded it.

## 5. Candidate form fields and validation

### Personal information

  -------------------------------------------------------------------------------------------------
  Field                   Type                                              Required rule
  ----------------------- ------------------------------------------------- -----------------------
  Full name               String                                            Required

  Email addresses         Array of normalized emails                        At least one contact
                                                                            method: email or phone

  Phone numbers           Array of                                          At least one contact
                          `{ countryCode, nationalNumber, e164, label? }`   method: email or phone

  Current location        `{ city?, state?, country? }`                     Required; recruiter may
                                                                            select "Not specified
                                                                            in resume" only if
                                                                            product owner approves
                                                                            this exception

  Pincode                 String                                            Optional; validate by
                                                                            country when known
  -------------------------------------------------------------------------------------------------

Do not assume phone 1 is always the primary phone. Store a phone array
with a primary marker or stable ordering. The UI can label the first two
as Phone 1 and Phone 2.

### Professional information

  -----------------------------------------------------------------------
  Field                   Type                    Required rule
  ----------------------- ----------------------- -----------------------
  Current designation     String                  Required; allow
                                                  explicit "Not
                                                  specified" only as a
                                                  controlled value if
                                                  approved

  Total experience        Number (years, decimal  Required; allow
                          allowed)                explicit "Not
                                                  specified" only as a
                                                  controlled value if
                                                  approved

  Current company         String                  Optional

  Previous companies      String array            Optional

  Skills                  Skill array             Require at least one
                                                  skill, or an explicit
                                                  "No skills listed"
                                                  confirmation if
                                                  approved
  -----------------------------------------------------------------------

### Education

Education is an array because a candidate may have multiple
qualifications.

Each entry:

-   Qualification / degree
-   Specialization / field of study
-   Institution
-   Graduation year
-   Education status: completed / pursuing / not specified

Require at least one education entry, or an explicit "Education not
provided in resume" confirmation. Do not force recruiters to fabricate
details.

### Recruitment information

-   Candidate source (required; configurable list such as LinkedIn,
    referral, job portal, email, agency, other)
-   Recruiter notes (optional)
-   Candidate status (default `new`; configurable)
-   Created by (server-derived)
-   Updated by (server-derived)

### Important validation policy

The initial product request was to make all metadata mandatory.
Implement completeness without fabricating data:

-   Required business fields must be filled with a real value OR an
    explicit controlled "Not provided / Not specified" state where the
    source does not contain the information.
-   Optional fields such as second phone, pincode, current company,
    previous companies, and notes should not be forced.
-   Email OR at least one valid phone is required; do not require both.
-   Never use dummy values such as `N/A`, `unknown@example.com`, or
    `0000000000` as substitutes.
-   Clearly show fields that were extracted, manually edited, or
    explicitly marked unavailable.

## 6. Rule-based extraction engine

### 6.1 Supported input types

MVP: - PDF with embedded text - DOCX

Optional after a parser spike: - Legacy DOC - Image-only/scanned PDF
through OCR

For image-only PDFs, mark extraction as `unsupported_or_no_text` and
allow manual registration. OCR is not part of the initial scope.

### 6.2 Extracted fields

  -----------------------------------------------------------------------
  Field                               Strategy
  ----------------------------------- -----------------------------------
  Full name                           First-page/header heuristics,
                                      exclude common headings and contact
                                      labels

  Email                               Regex with normalization and
                                      deduplication

  Phone 1 / Phone 2                   Find phone candidates and parse
                                      with `libphonenumber-js`; use
                                      document context and country hints

  Current location                    Match location patterns and known
                                      city/state/country dictionary;
                                      prefer labels such as Location,
                                      Current Location, Address

  Pincode                             Country-aware postcode pattern; do
                                      not assume every 6-digit number is
                                      an Indian PIN code without context

  Current designation                 Job-title dictionary plus nearby
                                      headings and employment context;
                                      avoid blindly taking the first
                                      title

  Skills                              Canonical skill dictionary and
                                      aliases; phrase/token matching with
                                      boundaries

  Education                           Degree/qualification dictionary,
                                      education-section detection,
                                      institution/year patterns

  Experience                          Employment date parsing and
                                      heuristics; return unknown when
                                      gaps/overlaps make calculation
                                      unreliable

  Current company                     Employment section/context
                                      heuristics

  Previous companies                  Employment history section/context
                                      heuristics
  -----------------------------------------------------------------------

### 6.3 Skill dictionary

Maintain a versioned skill catalog in code initially or a MongoDB
collection if admins need to manage it.

Each skill should have: - Canonical name - Aliases - Category - Active
flag

Examples: - JavaScript: JS, ECMAScript - TypeScript: TS - React:
ReactJS, React.js - Node.js: NodeJS, Node - PostgreSQL: Postgres

Use phrase matching and token boundaries. Avoid substring false
positives (for example, the skill `C` must not match every letter C in a
resume).

Only store explicitly mentioned skills as extracted skills in MVP. Do
not infer skills from job duties.

### 6.4 Extraction result contract

Return a consistent object containing: - `value` - `source`:
`rule_parser`, `manual`, or `not_provided` - `confidence`: optional
numeric value from 0 to 1 where a meaningful confidence estimate
exists - `evidence`: short source text or section reference where
practical - `reviewStatus`: `needs_review`, `confirmed`, or
`not_provided`

Do not pretend heuristic confidence is statistically calibrated. Use it
as a review hint only.

Example:

``` json
{
  "fullName": {
    "value": "John Doe",
    "source": "rule_parser",
    "confidence": 0.91,
    "reviewStatus": "needs_review"
  },
  "email": {
    "value": "john@example.com",
    "source": "rule_parser",
    "confidence": 1,
    "reviewStatus": "needs_review"
  },
  "phones": [
    {
      "countryCode": "+91",
      "nationalNumber": "9876543210",
      "e164": "+919876543210",
      "source": "rule_parser"
    }
  ],
  "skills": [
    {
      "name": "React",
      "source": "rule_parser"
    }
  ],
  "education": []
}
```

## 7. Duplicate detection and identity resolution

Do not use email as the candidate primary key. Use MongoDB ObjectId or
UUID as the internal candidate ID.

Normalize before matching: - Email: trim and lowercase. Do not remove
dots or plus-addressing because that is provider-specific and can merge
distinct addresses. - Phone: normalize to E.164 where valid. - Name:
trim, normalize whitespace, and compare case-insensitively; fuzzy
matching is a review signal only. - File: SHA-256 hash of original
bytes.

### Matching signals

  -----------------------------------------------------------------------
  Signal                              Interpretation
  ----------------------------------- -----------------------------------
  Same SHA-256 file hash              Exact same file; strong
                                      duplicate-file signal

  Exact normalized email              Strong possible same-person signal

  Exact normalized E.164 phone        Strong possible same-person signal

  Same name + same phone/email        Very strong match

  Same name + same location           Weak/moderate signal

  Same name only                      Weak signal; never auto-merge
  -----------------------------------------------------------------------

### Required behavior

1.  On upload/review, query likely matches using email and phone
    indexes.
2.  Show possible matches with the matching reasons.
3.  Recruiter chooses:
    -   Add this resume to an existing candidate.
    -   Create a new candidate.
    -   Cancel and inspect existing record.
4.  Never automatically merge two candidates.
5.  If the same exact file hash is already attached to the same
    candidate, warn and avoid storing another copy unless an authorized
    override is provided.
6.  If a new resume is associated with an existing candidate, create a
    new resume version and optionally update candidate metadata only
    after recruiter confirmation.
7.  Record the decision and acting recruiter.

## 8. MongoDB data model

Use separate collections for candidates, resumes, interactions, users,
storage accounts, and pending uploads.

### 8.1 `users`

``` ts
{
  _id: ObjectId;
  name: string;
  email: string;              // normalized, unique
  role: "admin" | "recruiter";
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### 8.2 `candidates`

``` ts
{
  _id: ObjectId;
  fullName: string;
  normalizedName: string;

  emails: string[];
  phones: Array<{
    countryCode?: string;
    nationalNumber: string;
    e164?: string;
    label?: string;
    isPrimary: boolean;
  }>;

  currentLocation: {
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;
    isNotProvided?: boolean;
  };

  professional: {
    designation: string;
    totalExperienceYears: number | null;
    experienceNotProvided?: boolean;
    currentCompany?: string;
    previousCompanies: string[];
    skills: Array<{
      canonicalName: string;
      category?: string;
      source: "rule_parser" | "manual";
    }>;
  };

  education: Array<{
    qualification: string;
    specialization?: string;
    institution?: string;
    graduationYear?: number;
    status?: "completed" | "pursuing" | "not_specified";
    notProvided?: boolean;
  }>;

  source: string;
  status: "new" | "contacted" | "shortlisted" | "on_hold" | "rejected" | "placed";
  notes?: string;

  createdBy: ObjectId;
  updatedBy: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
```

Use a consistent approach for explicit unavailable values. Do not mix
arbitrary strings like `"N/A"` with nulls. Prefer a structured
boolean/status field.

### 8.3 `storageAccounts`

One record for each connected Google Drive account.

``` ts
{
  _id: ObjectId;
  provider: "google_drive";
  displayName: string;
  googleAccountEmail: string;       // account identity, not candidate identity
  googleSubjectId?: string;         // stable Google account subject if available
  rootFolderId: string;
  status: "active" | "paused" | "reauth_required" | "disabled";
  priority: number;
  selectionWeight?: number;

  // Store encrypted OAuth credentials only.
  encryptedRefreshToken: string;
  encryptionKeyVersion: string;

  capacityBytes?: number;
  usedBytes?: number;
  reservedHeadroomBytes?: number;
  lastQuotaCheckAt?: Date;
  lastHealthCheckAt?: Date;
  lastUploadAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}
```

Never store OAuth refresh tokens in plaintext. Encrypt at rest using
authenticated encryption such as AES-256-GCM with a key held in Vercel
environment variables. Include key versioning and a documented rotation
procedure. Never log tokens or resumable upload session URLs.

### 8.4 `resumes`

Each resume record must point to the exact storage account and exact
file.

``` ts
{
  _id: ObjectId;
  candidateId: ObjectId;

  storage: {
    provider: "google_drive";
    storageAccountId: ObjectId;  // reference to storageAccounts._id
    driveFileId: string;         // exact Google Drive file ID
    driveFolderId: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
  };

  version: number;
  isLatest: boolean;
  uploadStatus: "uploaded" | "available" | "failed" | "deleted";
  uploadedBy: ObjectId;
  uploadedAt: Date;
  createdAt: Date;
}
```

The critical association is:

`resume.storage.storageAccountId` + `resume.storage.driveFileId`

Never attempt to locate a resume by searching all Google accounts or by
using the candidate email. The database mapping is authoritative.

### 8.5 `pendingUploads`

``` ts
{
  _id: ObjectId;
  uploadedBy: ObjectId;
  storageAccountId: ObjectId;
  driveFileId?: string;
  driveFolderId?: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes?: number;
  sha256?: string;

  status:
    | "initiated"
    | "uploading"
    | "uploaded"
    | "parsing"
    | "ready_for_review"
    | "registered"
    | "failed"
    | "expired";

  extractionStatus?: "success" | "partial" | "no_text" | "failed";
  extractionResult?: Record<string, unknown>;
  candidateId?: ObjectId;

  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

Use a TTL index on `expiresAt` only for pending-upload records. Do not
TTL-delete the underlying Drive file automatically without an explicit
cleanup workflow.

### 8.6 `interactions`

``` ts
{
  _id: ObjectId;
  candidateId: ObjectId;
  type: "phone_call" | "email" | "interview" | "message" | "other";
  occurredAt: Date;
  subject?: string;
  notes: string;
  outcome?: string;
  createdBy: ObjectId;
  createdAt: Date;
}
```

## 9. Multi-account Google Drive storage architecture

### 9.1 Required design

Support multiple Drive accounts through a storage-account registry. Do
not hardcode account emails or folder IDs in application logic.

The upload process: 1. Find active storage accounts. 2. Exclude accounts
requiring reauthentication or marked unhealthy. 3. Exclude accounts with
insufficient known capacity/headroom. 4. Select an account using
least-utilized or weighted round-robin policy. 5. Upload into that
account's configured root folder. 6. Persist `storageAccountId`,
`driveFileId`, and `driveFolderId` against the resume. 7. Return the
resume record ID to the client.

Start with one connected account. Add additional accounts through an
admin-only **Storage Accounts** settings page.

### 9.2 Account connection

Each storage account must be connected through an explicit Google OAuth
authorization flow controlled by an admin.

For each account: - Capture Google account identity. - Request only the
Drive scopes needed. - Obtain offline access/refresh token where
supported. - Encrypt and persist refresh token. - Create or verify the
application root folder. - Store root folder ID. - Perform a small
upload/read/delete health check using a test file. - Mark account active
only after health check passes.

Do not assume a Google service account can use a personal Gmail
account's 15 GB quota. For personal My Drive storage, use OAuth as the
actual account owner. If using Google Workspace Shared Drives,
investigate the supported service-account/shared-drive model separately.

### 9.3 Capacity and account selection

Use Drive `about.get` storage quota data where available, and track
application-managed bytes yourself.

Maintain: - Total quota where exposed - Used bytes where exposed -
Application-managed bytes - Reserved headroom - Last quota check - Last
successful upload

Do not rely on a warning email as the capacity control mechanism.

A reasonable initial policy: - Stop selecting an account at 85% of known
quota. - Mark account `paused` when capacity is insufficient or upload
returns a quota error. - Notify admin. - Retry upload against another
active account only when safe. - Never silently change the storage
account for an already saved resume.

Quota figures can be unavailable or differ by account type; treat
unknown quota as an admin-managed capacity setting and keep conservative
headroom.

### 9.4 Fetching the correct resume

When a recruiter clicks **View/Download Resume**:

1.  Browser requests `GET /api/resumes/:resumeId/download`.
2.  Server authenticates recruiter and authorizes access.
3.  Server loads resume record from MongoDB.
4.  Server reads `storageAccountId` from the resume record.
5.  Server loads that storage account's encrypted refresh token and
    root-folder configuration.
6.  Server decrypts token and refreshes access token if necessary.
7.  Server calls Google Drive `files.get` with the exact `driveFileId`
    and `alt=media`.
8.  Server streams the file to the browser with correct content type and
    safe `Content-Disposition`.
9.  Log access if audit logging is enabled.

Do not: - Search every Drive account for the candidate's email. - Store
public `webViewLink` as the only retrieval mechanism. - Make candidate
resumes public. - Return OAuth refresh/access tokens to the browser.

An authenticated server-side download route is the preferred initial
approach. For large files, stream the response rather than buffering the
entire file in memory. A short-lived, permission-checked
redirect/download mechanism may be evaluated later.

### 9.5 Drive folder layout

Use a root folder per connected storage account, for example:

``` text
Resume Repository/
  resumes/
    2026/
      12/
        <resume-record-id>__original-filename.pdf
```

Use generated safe filenames; keep the original filename in MongoDB. Do
not use candidate email as a Drive folder name or file identifier.

### 9.6 Multi-account risk

Multiple personal Gmail accounts are a temporary cost workaround, not a
robust long-term storage strategy: - Each personal account's storage is
shared among Drive, Gmail, and Photos. - Account recovery, suspension,
loss of access, quota changes, and OAuth revocation can make files
unavailable. - Manual account creation/rotation is operationally
fragile. - API quotas and OAuth verification/consent requirements still
apply. - Do not assume free accounts provide an unlimited aggregate
storage pool.

Design the provider abstraction so a future object-storage provider
(Cloudflare R2 or Amazon S3) can be added without changing
candidate/resume business logic.

## 10. Vercel upload architecture warning

Vercel Functions have request-body limits; the documented default limit
is 4.5 MB for function request/response payloads. Do not send arbitrary
resume binaries through a normal Next.js API route without accounting
for this.

Preferred design: 1. Browser requests an authenticated upload-session
endpoint. 2. Server selects the storage account and creates a Google
Drive resumable upload session. 3. Server returns a short-lived
upload-session URI and pending upload ID. 4. Browser uploads the file
bytes directly to the Google Drive resumable session. 5. Browser reports
completion to the server. 6. Server verifies the Drive file metadata and
finalizes the pending upload. 7. Server performs text extraction using a
safe, bounded strategy.

Treat the resumable session URI as a secret: never log it, store it in
analytics, or expose it beyond the authenticated upload flow. Verify
browser CORS behavior and resumable-upload flow in a technical spike
before committing to it. If direct browser upload is not viable for the
chosen setup, use a dedicated upload service or an approved
object-storage staging path rather than exceeding Vercel request limits.

## 11. API contracts

All endpoints require an authenticated and active recruiter unless
explicitly marked otherwise.

### Authentication

Auth.js routes for sign-in/sign-out/session. Enforce server-side
allowlist/active-user checks.

### Storage administration

-   `GET /api/admin/storage-accounts`
-   `POST /api/admin/storage-accounts/connect` --- begin OAuth
    connection
-   `GET /api/admin/storage-accounts/callback` --- OAuth callback
-   `POST /api/admin/storage-accounts/:id/health-check`
-   `PATCH /api/admin/storage-accounts/:id` --- pause/resume/update
    priority
-   `DELETE /api/admin/storage-accounts/:id` --- disable only after
    confirming no resume references will be orphaned

Do not physically delete an account mapping while resumes still
reference it. Disable it and preserve historical access/recovery
details.

### Upload

-   `POST /api/resumes/upload-session` --- choose storage account and
    create resumable upload session
-   Browser uploads bytes to the returned Google Drive session URI
-   `POST /api/resumes/:pendingUploadId/complete` --- verify uploaded
    file, save mapping, parse text
-   `GET /api/resumes/:pendingUploadId` --- retrieve
    processing/extraction result
-   `POST /api/candidates` --- create candidate and attach pending
    upload
-   `POST /api/candidates/:candidateId/resumes` --- add another resume
    version
-   `GET /api/resumes/:resumeId/download` --- authenticated file
    retrieval
-   `DELETE /api/resumes/:resumeId` --- soft delete or controlled
    deletion with Drive cleanup

### Candidates

-   `GET /api/candidates` --- paginated/filterable list
-   `POST /api/candidates` --- register candidate
-   `GET /api/candidates/:candidateId`
-   `PATCH /api/candidates/:candidateId`
-   `GET /api/candidates/:candidateId/possible-duplicates`

### Interactions

-   `GET /api/candidates/:candidateId/interactions`
-   `POST /api/candidates/:candidateId/interactions`
-   `PATCH /api/interactions/:interactionId`
-   `DELETE /api/interactions/:interactionId` --- admin/restricted
    operation

### Candidate list query

Support validated parameters such as: - `q` - `designation` - `skills`
and `skillMode=all|any` - `minExperience` - `maxExperience` - `city` -
`state` - `country` - `education` - `source` - `status` - `createdBy` -
`page` - `limit` - `sortBy` - `sortOrder`

Whitelist sortable/filterable fields. Never interpolate raw client input
into MongoDB operators.

## 12. Suggested Next.js project structure

``` text
src/
  app/
    (auth)/
      login/
    (app)/
      dashboard/
      candidates/
        page.tsx
        new/
        [candidateId]/
      add-resume/
      settings/
        storage/
    api/
      resumes/
      candidates/
      interactions/
      admin/
        storage-accounts/

  components/
    layout/
    candidates/
    resumes/
    interactions/
    forms/
    ui/

  modules/
    auth/
    candidates/
      candidate.model.ts
      candidate.schema.ts
      candidate.service.ts
      candidate.repository.ts
      candidate.validation.ts
    resumes/
      resume.model.ts
      resume.service.ts
      resume.repository.ts
      upload.service.ts
      download.service.ts
    storage/
      storage-provider.interface.ts
      google-drive/
        google-drive.provider.ts
        google-drive.oauth.ts
        google-drive.upload.ts
        google-drive.download.ts
    resume-parser/
      parser.service.ts
      parsers/
        pdf.parser.ts
        docx.parser.ts
      extractors/
        name.extractor.ts
        email.extractor.ts
        phone.extractor.ts
        location.extractor.ts
        pincode.extractor.ts
        designation.extractor.ts
        skills.extractor.ts
        education.extractor.ts
        experience.extractor.ts
      dictionaries/
        skills.ts
        designations.ts
        qualifications.ts
        locations.ts
    interactions/
    storage-accounts/

  lib/
    mongodb.ts
    env.ts
    encryption.ts
    auth.ts
    logger.ts

  types/
```

Add `import "server-only"` to modules that contain secrets or
server-only integrations.

## 13. Security and privacy requirements

-   Require authentication for every application page and API except the
    OAuth callback and explicitly public auth endpoints.
-   Enforce active-user checks on the server.
-   Use roles: `admin`, `recruiter`.
-   Only admins can connect/manage storage accounts and manage the user
    allowlist.
-   Encrypt Google refresh tokens at rest.
-   Keep encryption key and OAuth secrets in Vercel environment
    variables.
-   Never log resume contents, access tokens, refresh tokens, or
    upload-session URIs.
-   Keep Drive files private.
-   Serve downloads through authenticated server-side authorization.
-   Validate file size, extension, MIME type, and magic bytes.
-   Generate safe filenames; prevent path traversal.
-   Add rate limiting to login-sensitive and upload endpoints.
-   Use secure session cookies.
-   Add audit events for candidate create/update, resume
    upload/download/delete, duplicate decisions, storage-account
    changes, and user deactivation.
-   Define retention and deletion procedures for candidate personal
    data.
-   Do not store unnecessary sensitive personal information.
-   Back up MongoDB metadata and document a Drive account recovery
    procedure.

## 14. Indexes

Create indexes based on actual query patterns. Initial candidates:

``` ts
// candidates
{ normalizedName: 1 }
{ emails: 1 }
{ "phones.e164": 1 }
{ "professional.designation": 1 }
{ "professional.skills.canonicalName": 1 }
{ "professional.totalExperienceYears": 1 }
{ "currentLocation.city": 1, "currentLocation.state": 1 }
{ createdAt: -1 }

// resumes
{ candidateId: 1, uploadedAt: -1 }
{ "storage.storageAccountId": 1, "storage.driveFileId": 1 }
{ "storage.sha256": 1 }

// interactions
{ candidateId: 1, occurredAt: -1 }

// pendingUploads
{ status: 1, createdAt: -1 }
{ expiresAt: 1 } // TTL

// users
{ email: 1 } // unique
```

Avoid adding every possible compound index before measuring queries. Use
`explain()` and review index usage.

## 15. Error handling and consistency

MongoDB and Google Drive do not share a transaction. Implement an
explicit upload state machine.

Suggested flow:

`initiated -> uploading -> uploaded -> parsing -> ready_for_review -> registered`

Failure cases: - Drive upload fails: mark pending upload failed; allow
retry. - Drive upload succeeds but parsing fails: keep file; allow
manual entry. - Drive upload succeeds but MongoDB finalization fails:
retry finalization using the pending upload ID and exact Drive file
ID. - Candidate save fails: keep pending upload available for retry; do
not re-upload the file. - Candidate registration succeeds: mark pending
upload registered and create resume reference. - Candidate registration
is abandoned: expire pending record after a configurable period; cleanup
Drive file only through a deliberate orphan-cleanup job after verifying
it is not referenced.

Use idempotency keys or unique pending upload IDs to prevent duplicate
candidate/resume records on retry.

## 16. Environment variables

Example names; never commit real values:

``` env
MONGODB_URI=
MONGODB_DB_NAME=

AUTH_SECRET=
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
AUTH_ALLOWED_EMAILS=

GOOGLE_DRIVE_OAUTH_CLIENT_ID=
GOOGLE_DRIVE_OAUTH_CLIENT_SECRET=
GOOGLE_DRIVE_OAUTH_REDIRECT_URI=

STORAGE_TOKEN_ENCRYPTION_KEY=
STORAGE_TOKEN_ENCRYPTION_KEY_VERSION=

APP_BASE_URL=
MAX_RESUME_FILE_SIZE_BYTES=
```

If login OAuth and Drive-account OAuth use different Google Cloud
projects/clients, use separate variable names and document their
purpose. Never reuse a personal developer token in production.

## 17. Implementation milestones

### Milestone 0 --- Technical spikes

-   Verify Google OAuth flow for login and for connecting a separate
    Drive storage account.
-   Verify encrypted refresh-token storage and token refresh.
-   Verify Drive resumable upload from the browser with the selected
    Vercel deployment.
-   Verify server-side download/streaming from a specific Drive account.
-   Verify PDF and DOCX text extraction in Vercel Node.js runtime.
-   Confirm file size limits and package compatibility.

### Milestone 1 --- Foundation

-   Initialize Next.js App Router + TypeScript.
-   Configure Tailwind/shadcn.
-   Configure MongoDB Atlas and Mongoose.
-   Add environment validation.
-   Implement Auth.js Google login and recruiter allowlist.
-   Add user model and admin seed/bootstrap process.

### Milestone 2 --- Storage foundation

-   Implement storage provider interface.
-   Implement Google Drive OAuth account connection.
-   Implement encrypted token storage.
-   Implement storage account registry and admin UI.
-   Implement account health checks and capacity tracking.
-   Implement upload session and Drive resumable upload.
-   Implement authenticated download by
    `storageAccountId + driveFileId`.

### Milestone 3 --- Resume intake and parser

-   Build minimal upload screen.
-   Validate PDF/DOCX.
-   Extract text.
-   Implement email and phone extraction.
-   Implement name, location, pincode and designation heuristics.
-   Implement skills and education dictionaries.
-   Return extraction result without creating candidate automatically.
-   Build editable review drawer.

### Milestone 4 --- Candidate management

-   Implement candidate and resume collections.
-   Implement required-field validation and explicit not-provided
    states.
-   Implement candidate registration and resume association.
-   Implement duplicate detection and recruiter decision UI.
-   Implement candidate detail/edit pages.
-   Support multiple resume versions.

### Milestone 5 --- Search and interactions

-   Candidate list with pagination.
-   Structured filters and AND/OR skill search.
-   Resume download.
-   Interaction timeline and create interaction.
-   Audit events.

### Milestone 6 --- Production readiness

-   Test access control and private file retrieval.
-   Test storage-account disconnect/revocation.
-   Test Drive quota/full-account behavior.
-   Test duplicate upload and retries.
-   Test MongoDB connection reuse in Vercel serverless functions.
-   Configure production environment variables.
-   Configure backups and operational alerts.
-   Document account recovery and storage migration.

## 18. Acceptance criteria

The MVP is ready when:

1.  Only authorized recruitment-team users can sign in.
2.  Every candidate create/update records the authenticated recruiter.
3.  Recruiter can upload a supported resume.
4.  Original file is stored privately in a configured Drive account.
5.  MongoDB records the exact storage account ID and Drive file ID.
6.  The application extracts available supported fields without AI.
7.  Extraction failure does not prevent manual candidate registration.
8.  The review form is prefilled and editable.
9.  Recruiter must complete required fields or explicitly mark
    unavailable values.
10. Possible duplicate candidates are shown before registration.
11. Recruiter decides whether to associate a new resume with an existing
    candidate or create a new candidate.
12. A resume can be retrieved from the exact Drive account that stores
    it.
13. Adding another Drive account does not require changing
    candidate/resume business logic.
14. Candidate list supports pagination and the agreed filters.
15. Multiple resume versions and interaction history are supported.
16. No Drive file is public by default.
17. Failed uploads and retries do not create uncontrolled orphan files
    or duplicate candidate records.

## 19. Cursor instructions

Use this document as the implementation source of truth.

Before coding: 1. Inspect the existing repository and report its current
structure. 2. Identify existing conventions and dependencies; do not
replace working setup without reason. 3. Produce a short implementation
plan mapped to the milestones above. 4. Identify any requirement that
conflicts with Vercel, Google Drive API, or MongoDB Atlas limits. 5.
Implement one milestone at a time. 6. Add tests for parsing, validation,
duplicate detection, storage account selection, and file retrieval. 7.
Do not invent environment values or pretend external integrations are
configured. 8. Keep all secrets server-side. 9. Ask before making paid
infrastructure changes or enabling paid services. 10. Update the README
with local setup, OAuth configuration, environment variables, and
deployment instructions.

If a requirement is unclear, explain the trade-off and ask before making
an irreversible architectural decision.
