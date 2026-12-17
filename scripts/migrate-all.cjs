const { spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..");
const services = ["identity", "operator", "parking", "reservation"];
const databaseUrls = new Map(
  services.map((service) => [
    service,
    process.env[`${service.toUpperCase()}_DATABASE_URL`],
  ]),
);

for (const [service, databaseUrl] of databaseUrls) {
  if (!databaseUrl) {
    process.stderr.write(`${service.toUpperCase()}_DATABASE_URL is required\n`);
    process.exit(1);
  }
}

for (const service of services) {
  const result = spawnSync(
    process.execPath,
    [path.join(root, "services", service, "scripts", "migrate.cjs"), "up"],
    {
      cwd: root,
      env: {
        ...process.env,
        DATABASE_URL: databaseUrls.get(service),
      },
      stdio: "inherit",
    },
  );

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
