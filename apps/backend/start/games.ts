import games from "#services/games";
import app from "@adonisjs/core/services/app";
import logger from "@adonisjs/core/services/logger";

const cleanUp = () =>
    games.cleanUp().catch((error) => logger.error({ err: error }, "Failed to clean up the old games"));

const interval = setInterval(cleanUp, 60 * 60 * 1000);

app.ready(cleanUp);
app.terminating(() => clearInterval(interval));
