const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const databasePath = path.resolve(
  __dirname,
  "..",
  process.env.DB_PATH || "database/exam-portal.db"
);

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma("foreign_keys = ON");

const schemaPath = path.join(__dirname, "..", "database", "schema.sql");
database.exec(fs.readFileSync(schemaPath, "utf8"));

module.exports = database;
