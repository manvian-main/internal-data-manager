import { z } from "zod";
import { parseEmailList } from "@/modules/auth/access";

const envSchema = z.object({
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1).default("resume_repository"),
  AUTH_SECRET: z.string().min(32),
  AUTH_GOOGLE_ID: z.string().min(1),
  AUTH_GOOGLE_SECRET: z.string().min(1),
  AUTH_ALLOWED_EMAILS: z.string().refine((value) => parseEmailList(value).length > 0, {
    message: "AUTH_ALLOWED_EMAILS must contain at least one valid email address",
  }),
  AUTH_ADMIN_EMAILS: z.string().default(""),
  AUTH_GOOGLE_HOSTED_DOMAIN: z.string().default(""),
  APP_BASE_URL: z.url().default("http://localhost:3000"),
});

export type AppEnv = z.infer<typeof envSchema>;

export type EnvInspection<T = AppEnv> =
  | { ok: true; env: T }
  | { ok: false; missing: string[]; invalid: string[] };

const requiredNames = [
  "MONGODB_URI",
  "AUTH_SECRET",
  "AUTH_GOOGLE_ID",
  "AUTH_GOOGLE_SECRET",
  "AUTH_ALLOWED_EMAILS",
] as const;

function readProcessEnv() {
  return {
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB_NAME: process.env.MONGODB_DB_NAME,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_GOOGLE_ID: process.env.AUTH_GOOGLE_ID,
    AUTH_GOOGLE_SECRET: process.env.AUTH_GOOGLE_SECRET,
    AUTH_ALLOWED_EMAILS: process.env.AUTH_ALLOWED_EMAILS,
    AUTH_ADMIN_EMAILS: process.env.AUTH_ADMIN_EMAILS,
    AUTH_GOOGLE_HOSTED_DOMAIN: process.env.AUTH_GOOGLE_HOSTED_DOMAIN,
    APP_BASE_URL: process.env.APP_BASE_URL,
  };
}

export function inspectEnv(): EnvInspection {
  const raw = readProcessEnv();
  const missing = requiredNames.filter((name) => !raw[name]?.trim());
  const parsed = envSchema.safeParse(raw);

  if (parsed.success) {
    return { ok: true, env: parsed.data };
  }

  const invalid = parsed.error.issues
    .map((issue) => issue.path[0])
    .filter((path): path is string => typeof path === "string")
    .filter((path) => !missing.includes(path as (typeof requiredNames)[number]));

  return {
    ok: false,
    missing: [...missing],
    invalid: [...new Set(invalid)],
  };
}

export function getEnv(): AppEnv {
  const inspection = inspectEnv();
  if (!inspection.ok) {
    const details = [
      inspection.missing.length > 0 ? `missing ${inspection.missing.join(", ")}` : null,
      inspection.invalid.length > 0 ? `invalid ${inspection.invalid.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join("; ");

    throw new Error(`Environment is not configured: ${details}`);
  }

  return inspection.env;
}

const storageRequiredNames = [
  "GOOGLE_DRIVE_OAUTH_CLIENT_ID",
  "GOOGLE_DRIVE_OAUTH_CLIENT_SECRET",
  "GOOGLE_DRIVE_OAUTH_REDIRECT_URI",
  "STORAGE_TOKEN_ENCRYPTION_KEY",
] as const;

const storageSchema = z.object({
  GOOGLE_DRIVE_OAUTH_CLIENT_ID: z.string().min(1),
  GOOGLE_DRIVE_OAUTH_CLIENT_SECRET: z.string().min(1),
  GOOGLE_DRIVE_OAUTH_REDIRECT_URI: z.url(),
  STORAGE_TOKEN_ENCRYPTION_KEY: z.string().refine(isAes256KeyMaterial, {
    message: "STORAGE_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key",
  }),
  STORAGE_TOKEN_ENCRYPTION_KEY_VERSION: z.string().min(1).default("1"),
  GOOGLE_DRIVE_REFRESH_TOKEN: z.string().default(""),
  MAX_RESUME_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(10_485_760),
});

export type StorageEnv = z.infer<typeof storageSchema>;

function isAes256KeyMaterial(value: string) {
  return Buffer.from(value.trim(), "base64").length === 32;
}

function readStorageEnv() {
  const maxBytes = process.env.MAX_RESUME_FILE_SIZE_BYTES?.trim();
  const keyVersion = process.env.STORAGE_TOKEN_ENCRYPTION_KEY_VERSION?.trim();

  return {
    GOOGLE_DRIVE_OAUTH_CLIENT_ID: process.env.GOOGLE_DRIVE_OAUTH_CLIENT_ID,
    GOOGLE_DRIVE_OAUTH_CLIENT_SECRET: process.env.GOOGLE_DRIVE_OAUTH_CLIENT_SECRET,
    GOOGLE_DRIVE_OAUTH_REDIRECT_URI: process.env.GOOGLE_DRIVE_OAUTH_REDIRECT_URI,
    STORAGE_TOKEN_ENCRYPTION_KEY: process.env.STORAGE_TOKEN_ENCRYPTION_KEY,
    STORAGE_TOKEN_ENCRYPTION_KEY_VERSION: keyVersion || undefined,
    GOOGLE_DRIVE_REFRESH_TOKEN: process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim() ?? "",
    MAX_RESUME_FILE_SIZE_BYTES: maxBytes || undefined,
  };
}

export function inspectStorageEnv(): EnvInspection<StorageEnv> {
  const raw = readStorageEnv();
  const missing = storageRequiredNames.filter((name) => !raw[name]?.trim());
  const parsed = storageSchema.safeParse(raw);

  if (parsed.success) {
    return { ok: true, env: parsed.data };
  }

  const invalid = parsed.error.issues
    .map((issue) => issue.path[0])
    .filter((path): path is string => typeof path === "string")
    .filter((path) => !missing.includes(path as (typeof storageRequiredNames)[number]));

  return {
    ok: false,
    missing: [...missing],
    invalid: [...new Set(invalid)],
  };
}

export function hasServerDriveCredential() {
  return Boolean(process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim());
}

export function getStorageEnv(): StorageEnv {
  const inspection = inspectStorageEnv();
  if (!inspection.ok) {
    const details = [
      inspection.missing.length > 0 ? `missing ${inspection.missing.join(", ")}` : null,
      inspection.invalid.length > 0 ? `invalid ${inspection.invalid.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join("; ");

    throw new Error(`Drive storage is not configured: ${details}`);
  }

  return inspection.env;
}
