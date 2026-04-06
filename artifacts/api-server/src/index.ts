import cron from "node-cron";
import app from "./app";
import { logger } from "./lib/logger";
import { updateLeaderboard } from "./lib/leaderboardUpdater.js";
import { needsUpdate } from "./lib/leaderboardDb.js";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // ── Leaderboard cron: every day at 09:00 Lisbon time ──────────────────────
  // "0 9 * * *" in Europe/Lisbon handles WET (UTC+0) and WEST (UTC+1) automatically
  cron.schedule("0 9 * * *", async () => {
    logger.info("⏰ Cron: running daily leaderboard update (09:00 Lisboa)");
    await updateLeaderboard();
  }, { timezone: "Europe/Lisbon" });

  logger.info("Leaderboard cron scheduled: daily at 09:00 Europe/Lisbon");

  // On startup: run if not updated today and it's already past 9am Lisbon
  try {
    if (await needsUpdate()) {
      logger.info("Startup: leaderboard is stale, running update...");
      await updateLeaderboard();
    } else {
      logger.info("Startup: leaderboard is up to date.");
    }
  } catch (startupErr) {
    logger.warn({ startupErr }, "Startup leaderboard check failed (non-fatal)");
  }
});
