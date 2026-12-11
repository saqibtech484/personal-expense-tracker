
import mongoose from "mongoose";
import app from "../server.js";

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = {
    conn: null,
    promise: null
  };
}

export default async function handler(req, res) {
  try {
    if (!process.env.MONGO_URI) {
      return res.status(500).json({
        message: "MONGO_URI is missing"
      });
    }

    if (!cached.conn) {
      if (!cached.promise) {
        cached.promise = mongoose.connect(process.env.MONGO_URI);
      }

      cached.conn = await cached.promise;
    }

    const apiPath = req.query.path;

    if (apiPath) {
      const path = Array.isArray(apiPath)
        ? apiPath.join("/")
        : apiPath;

      req.url = `/api/${path}`;
    }

    return app(req, res);

  } catch (error) {
    console.error("Database connection error:", error);

    return res.status(500).json({
      message: "Database connection failed"
    });
  }
}
