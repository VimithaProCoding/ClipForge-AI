import path from "node:path";
import dotenv from "dotenv";
// import crypto from "node:crypto";
// console.log(crypto.randomBytes(64).toString('hex'))
// process.exit()


dotenv.config({ path: path.resolve(process.cwd(), "config/.env") });

function requireSecret(name) {
  const value = process.env[name];
  if (!value || Buffer.byteLength(value, "utf8") < 64) {
    throw new Error(`${name} must be set and at least 64 bytes`);
  }
  return value;
}


const PORT = Number(process.env.PORT || 5000);
const NODE_ENV = process.env.NODE_ENV || "development";
const JWT_SECRET = requireSecret("JWT_SECRET");
const REFRESH_SECRET = requireSecret("REFRESH_SECRET");
const ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_TTL || "15m";
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 7);
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const DB_PATH = path.resolve(
  process.cwd(),
  process.env.DB_PATH || "database/clipforge.db"
);
const UPLOAD_DIR = path.resolve(
  process.cwd(),
  process.env.UPLOAD_DIR || "storage/uploads"
);
const TEMP_DIR = path.resolve(
  process.cwd(),
  process.env.TEMP_DIR || "storage/temp"
);
const OUTPUT_DIR = path.resolve(
  process.cwd(),
  process.env.OUTPUT_DIR || "storage/outputs"
);

export const env = {
  PORT,
  NODE_ENV,
  JWT_SECRET,
  REFRESH_SECRET,
  ACCESS_TOKEN_TTL,
  REFRESH_TOKEN_TTL_DAYS,
  DB_PATH,
  UPLOAD_DIR,
  TEMP_DIR,
  OUTPUT_DIR,
  MAX_UPLOAD_SIZE_MB: Number(process.env.MAX_UPLOAD_SIZE_MB || 200),
  GROQ_API_KEY,
  GROQ_MODEL
};


// console.log(require('crypto').randomBytes(64).toString('hex'))