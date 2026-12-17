const { spawnSync } = require("node:child_process");
const path = require("node:path");

const action = process.argv[2];
const databaseUrl = process.env.DATABASE_URL;

if (!["up", "down"].includes(action)) {
  process.stderr.write("Usage: node scripts/migrate.cjs <up|down>\n");
  process.exit(1);
}
if (!databaseUrl) {
  process.stderr.write("DATABASE_URL is required\n");
  process.exit(1);
}

const cli = require.resolve("node-pg-migrate/bin/node-pg-migrate");
const result = spawnSync(
  process.execPath,
  [cli, action, "-m", path.join(__dirname, "..", "migrations"), "-d", "DATABASE_URL"],
  { stdio: "inherit", cwd: path.join(__dirname, "..") },
);

if (result.error) {
  throw result.error;
}
process.exit(result.status ?? 1);
