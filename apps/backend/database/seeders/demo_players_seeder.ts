import User from "#models/user";
import { randomUUID } from "node:crypto";
import lichess from "#services/lichess";
import db from "@adonisjs/lucid/services/db";
import { faker } from "@faker-js/faker/locale/en";
import { BaseSeeder } from "@adonisjs/lucid/seeders";
import demoGames, { demoEmailDomain } from "#services/demo_games";

const playerCount = 20;
const gameCount = 300;
const lowestRating = 800;
const highestRating = 2200;
const usernameLength = 20;

const createUsername = (): string =>
    faker.internet
        .username()
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .slice(0, usernameLength);

export default class extends BaseSeeder {
    async run() {
        if (await User.query().whereLike("email", `%${demoEmailDomain}`).first()) return;

        const games = await lichess.getFirstGames(gameCount);
        const usernames = await this.pickUsernames();

        await db.transaction(async (client) => {
            const users = await User.createMany(
                usernames.map((username, index) => ({
                    username,
                    startingRating: Math.round(
                        lowestRating + (index * (highestRating - lowestRating)) / (playerCount - 1),
                    ),
                    email: `${username.toLowerCase()}${demoEmailDomain}`,
                    password: randomUUID(),
                })),
                { client },
            );
            await demoGames.fillDemoPlayers(users, games, client);
        });
    }

    private async pickUsernames(): Promise<string[]> {
        const usernames = new Map<string, string>();

        while (usernames.size < playerCount) {
            const username = createUsername();
            const isTaken = await User.query().whereRaw("lower(username) = ?", [username.toLowerCase()]).first();
            if (!isTaken) usernames.set(username.toLowerCase(), username);
        }

        return [...usernames.values()];
    }
}
