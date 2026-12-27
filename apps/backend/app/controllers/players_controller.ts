import type User from "#models/user";
import type { HttpContext } from "@adonisjs/core/http";
import { Exception } from "@adonisjs/core/exceptions";
import players, { ratings } from "#services/players";
import { playedGamesValidator, rankingValidator } from "#validators/player";

export default class PlayersController {
    async show({ params }: HttpContext) {
        return players.getProfile(await this.find(params.username));
    }

    async games({ params, request }: HttpContext) {
        const { page = 1, perPage = 10, ...filters } = await request.validateUsing(playedGamesValidator);
        const user = await this.find(params.username);

        return players.getGames(user.id, page, perPage, filters);
    }

    async statistics({ params }: HttpContext) {
        const user = await this.find(params.username);

        return players.getStatistics(user.id);
    }

    async ranking({ request }: HttpContext) {
        const { params } = await request.validateUsing(rankingValidator);

        return { players: await ratings.getRanking(params.category) };
    }

    private async find(username: string): Promise<User> {
        const user = await players.findUser(username);
        if (!user) throw new Exception("Player not found", { status: 404 });

        return user;
    }
}
