// Backward-compatible entry point; the current homepage uses the HOME04 acceptance suite.
if (process.env.HOME02_URL && !process.env.HOME04_URL) {
  process.env.HOME04_URL = process.env.HOME02_URL;
}
await import("./home04-shots.mjs");
