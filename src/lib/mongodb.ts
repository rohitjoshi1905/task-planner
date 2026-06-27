import "server-only";
import { MongoClient, type Db, type Collection } from "mongodb";
import type { AppNotification, Task, User } from "./types";

const uri = process.env.MONGO_URI;
if (!uri) {
  throw new Error("MONGO_URI is not set. Add it to .env.local");
}

// Cache the client across hot reloads in dev to avoid exhausting connections.
declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = new MongoClient(uri).connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  clientPromise = new MongoClient(uri).connect();
}

/** Returns the default database from the connection string (task_planner). */
export async function getDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db();
}

export async function usersCollection(): Promise<Collection<User>> {
  return (await getDb()).collection<User>("users");
}

export async function tasksCollection(): Promise<Collection<Task>> {
  return (await getDb()).collection<Task>("tasks");
}

export async function notificationsCollection(): Promise<
  Collection<AppNotification>
> {
  return (await getDb()).collection<AppNotification>("notifications");
}

export default clientPromise;
