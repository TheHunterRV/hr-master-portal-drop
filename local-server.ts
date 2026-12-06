import { startServer } from "./server.ts";

if (process.argv.includes("--production")) process.env.NODE_ENV = "production";

startServer().catch((error) => {
  console.error("Could not start the HR portal:", error);
  process.exitCode = 1;
});
