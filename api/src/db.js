const path = require("path");
const { Pool } = require("pg");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: String(process.env.DATABASE_URL) })
  : new Pool({
      host: String(process.env.DB_HOST || "127.0.0.1"),
      port: Number(process.env.DB_PORT || 5433),
      database: String(process.env.DB_NAME || "diatinf_x"),
      user: String(process.env.DB_USER || "postgres"),
      password: String(process.env.DB_PASSWORD || "diatinf123"),
    });

module.exports = pool;
