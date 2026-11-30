// Loads environment variables for the standalone scripts: .env.local first
// (Next.js convention), then .env.
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();
