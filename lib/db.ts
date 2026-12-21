import { neon } from "@neondatabase/serverless";

// one shared "phone line" to the database
export const sql = neon(process.env.DATABASE_URL!);