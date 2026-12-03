import "server-only";
import { Resolver } from "node:dns/promises";
import mongoose from "mongoose";
import { io } from "next/cache";
import { getEnv } from "@/lib/env";
import { buildDirectMongoUri } from "@/lib/mongo-uri";

const srvResolver = new Resolver();
srvResolver.setServers(["1.1.1.1", "8.8.8.8"]);

async function connectionUri(uri: string) {
  if (!uri.startsWith("mongodb+srv://")) {
    return uri;
  }

  const parsed = new URL(uri);
  const lookupName = `_mongodb._tcp.${parsed.hostname}`;

  try {
    const [records, txt] = await Promise.all([
      srvResolver.resolveSrv(lookupName),
      srvResolver.resolveTxt(lookupName).catch(() => [] as string[][]),
    ]);

    if (records.length === 0) {
      return uri;
    }

    return buildDirectMongoUri({
      srvUri: uri,
      records,
      txt: txt.flat().join(""),
    });
  } catch {
    return uri;
  }
}

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
  mongooseCache?: MongooseCache;
};

const cache: MongooseCache = globalForMongoose.mongooseCache ?? {
  conn: null,
  promise: null,
};

globalForMongoose.mongooseCache = cache;

function connectionInProgress() {
  return mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2;
}

async function openConnection() {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose;
  }

  const env = getEnv();
  const uri = await connectionUri(env.MONGODB_URI);

  // Another caller may have opened Mongo while the SRV lookup was in flight.
  // Reuse that connection instead of calling connect with a second string.
  if (connectionInProgress()) {
    await mongoose.connection.asPromise();
    return mongoose;
  }

  return mongoose.connect(uri, {
    dbName: env.MONGODB_DB_NAME,
    bufferCommands: false,
  });
}

export async function connectToDatabase() {
  await io();
  if (mongoose.connection.readyState === 1) {
    cache.conn = mongoose;
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = openConnection().catch((error: unknown) => {
      cache.promise = null;
      cache.conn = null;
      throw error;
    });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
