import "server-only";
import mongoose from "mongoose";

const globalForMongo = globalThis as unknown as { mongoose?: Promise<typeof mongoose> };

/**
 * Connects once and reuses the connection across hot reloads and requests.
 * Call `await connectDb()` before using any model.
 */
export function connectDb() {
  if (!globalForMongo.mongoose) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");
    globalForMongo.mongoose = mongoose.connect(uri).catch((err) => {
      globalForMongo.mongoose = undefined; // let the next request retry
      throw err;
    });
  }
  return globalForMongo.mongoose;
}
