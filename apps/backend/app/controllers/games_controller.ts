import games from "#services/games";
import { ensureIdentity } from "#services/identity";
import type { HttpContext } from "@adonisjs/core/http";
import { createGameValidator, messageValidator, moveValidator } from "#validators/game";

export default class GamesController {
    async create(ctx: HttpContext) {
        const { variant, timeControl, side } = await ctx.request.validateUsing(createGameValidator);

        return games.create(ensureIdentity(ctx), variant, timeControl, side);
    }

    async show({ params }: HttpContext) {
        return games.review(params.id);
    }

    async join(ctx: HttpContext) {
        return games.join(ctx.params.id, ensureIdentity(ctx));
    }

    async move({ params, identity, request }: HttpContext) {
        return games.move(params.id, identity, await request.validateUsing(moveValidator));
    }

    async abort({ params, identity }: HttpContext) {
        return games.abort(params.id, identity);
    }

    async resign({ params, identity }: HttpContext) {
        return games.resign(params.id, identity);
    }

    async offerDraw({ params, identity }: HttpContext) {
        return games.offerDraw(params.id, identity);
    }

    async declineDraw({ params, identity }: HttpContext) {
        return games.declineDraw(params.id, identity);
    }

    async offerRematch({ params, identity }: HttpContext) {
        return games.offerRematch(params.id, identity);
    }

    async declineRematch({ params, identity }: HttpContext) {
        return games.declineRematch(params.id, identity);
    }

    async sendMessage({ params, identity, request }: HttpContext) {
        const { text } = await request.validateUsing(messageValidator);

        return games.sendMessage(params.id, identity, text);
    }
}
