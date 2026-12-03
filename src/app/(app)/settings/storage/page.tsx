import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasServerDriveCredential, inspectStorageEnv } from "@/lib/env";
import { requireAdmin } from "@/modules/auth/current-user";
import { listVisibleStorageAccounts } from "@/modules/storage/storage-account.service";
import type { StorageAccountSummary } from "@/modules/storage/storage-account.model";

const noticeCopy: Record<string, string> = {
  connected: "Drive account connected and the health check passed.",
  health_ok: "Health check passed. The account is active.",
  paused: "The account is paused and will not be selected for new uploads.",
  resumed: "The account is active again.",
  disabled: "The account is disabled. Existing resumes can still be downloaded.",
};

const errorCopy: Record<string, string> = {
  not_configured: "Drive storage is not configured. Fill in the missing values before connecting.",
  oauth_denied: "Google authorization was cancelled.",
  no_refresh_token: "Google did not return a refresh token. Remove the app's Drive access and connect again.",
  state: "The Drive connection could not be verified. Start the connection again.",
  health_failed: "The account was saved, but the health check failed. It stays paused.",
  reauth: "Drive rejected the saved token. Connect the account again.",
  drive_error: "Google Drive could not finish the connection.",
  drive_profile: "Google did not return an account email for this Drive connection.",
  invalid_status: "That account change is not available from its current status.",
  not_found: "That storage account was not found.",
};

const expectedRedirectUri = "http://localhost:3000/api/admin/storage-accounts/callback";

export default function StorageSettingsPage({
  searchParams,
}: PageProps<"/settings/storage">) {
  return (
    <Suspense fallback={<StorageFallback />}>
      <StorageSettings searchParams={searchParams} />
    </Suspense>
  );
}

async function StorageSettings({
  searchParams,
}: {
  searchParams: PageProps<"/settings/storage">["searchParams"];
}) {
  await requireAdmin();
  const params = await searchParams;
  const notice = firstParam(params.notice);
  const error = firstParam(params.error);
  const storage = inspectStorageEnv();
  const accounts = storage.ok ? await listVisibleStorageAccounts() : [];
  const redirectUri = process.env.GOOGLE_DRIVE_OAUTH_REDIRECT_URI?.trim() || expectedRedirectUri;
  const serverDriveReady = hasServerDriveCredential();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="text-3xl font-medium tracking-tight">Drive storage</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Resume files use the Drive credential stored on the server. People who sign in do not
          connect a Drive, and a signed-in Google account is never used as storage.
        </p>
      </div>

      {notice && noticeCopy[notice] ? (
        <p className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm">{noticeCopy[notice]}</p>
      ) : null}
      {error && errorCopy[error] ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">{errorCopy[error]}</p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Drive OAuth client</CardTitle>
          <CardDescription>
            This is a different Google client from recruiter sign-in. Scope is drive.file only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            Authorized redirect URI: <span className="font-mono text-xs">{redirectUri}</span>
          </p>
          {serverDriveReady ? (
            <p className="text-muted-foreground">The server Drive credential is set. New uploads use that Drive only.</p>
          ) : (
            <p>GOOGLE_DRIVE_REFRESH_TOKEN is not set. New uploads are stopped.</p>
          )}
          {storage.ok ? (
            <p className="text-muted-foreground">The Drive client and encryption key are set.</p>
          ) : (
            <div>
              <p>Storage is not ready until these values are set:</p>
              <ul className="mt-2 list-disc pl-5 text-muted-foreground">
                {storage.missing.map((name) => (
                  <li key={name}>{name}</li>
                ))}
                {storage.invalid.map((name) => (
                  <li key={name}>{name} is set, but the value is not usable</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {accounts.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No storage accounts</CardTitle>
            <CardDescription>New uploads stay off until the server Drive credential is set.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      )}
    </main>
  );
}

function AccountCard({ account }: { account: StorageAccountSummary }) {
  const used = formatBytes(account.usedBytes);
  const capacity = formatBytes(account.capacityBytes);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{account.googleAccountEmail}</CardTitle>
        <CardDescription>
          {labelStatus(account.status)} · priority {account.priority} · key version {account.encryptionKeyVersion}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p>
          Usage {used} of {capacity}. Headroom reserved: {formatBytes(account.reservedHeadroomBytes)}.
        </p>
        <p className="text-muted-foreground">Last health check: {formatWhen(account.lastHealthCheckAt)}</p>
        <div className="flex flex-wrap gap-2">
          {account.status !== "disabled" && account.status !== "reauth_required" ? (
            <form action={`/api/admin/storage-accounts/${account.id}/health-check`} method="post">
              <Button type="submit" variant="outline">
                Check health
              </Button>
            </form>
          ) : null}
          {account.status === "active" ? (
            <StatusForm id={account.id} intent="pause" label="Pause" />
          ) : null}
          {account.status === "paused" ? (
            <StatusForm id={account.id} intent="resume" label="Resume" />
          ) : null}
          {account.status !== "disabled" ? (
            <StatusForm id={account.id} intent="disable" label="Disable" />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function StatusForm({ id, intent, label }: { id: string; intent: string; label: string }) {
  return (
    <form action={`/api/admin/storage-accounts/${id}`} method="post">
      <input type="hidden" name="intent" value={intent} />
      <Button type="submit" variant={intent === "disable" ? "destructive" : "outline"}>
        {label}
      </Button>
    </form>
  );
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function labelStatus(status: StorageAccountSummary["status"]) {
  if (status === "reauth_required") {
    return "Needs reconnect";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatBytes(value: number | undefined) {
  if (value == null) {
    return "unknown";
  }

  const gigabytes = value / 1024 ** 3;
  if (gigabytes >= 1) {
    return `${gigabytes.toFixed(1)} GB`;
  }

  return `${Math.round(value / 1024 ** 2)} MB`;
}

function formatWhen(value: Date | undefined) {
  if (!value) {
    return "not yet";
  }

  return `${value.toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

function StorageFallback() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-8 text-sm text-muted-foreground">
      Loading storage accounts…
    </main>
  );
}
