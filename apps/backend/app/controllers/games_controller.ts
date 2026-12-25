import games from "#services/games";
import identityConfig from "#config/identity";
import type { HttpContext } from "@adonisjs/core/http";
import { createGameValidator, moveValidator } from "#validators/game";

export default class GamesController {
    async create(ctx: HttpContext) {
        const { variant, timeControl, side } = await ctx.request.validateUsing(createGameValidator);

        return games.create(this.identify(ctx), variant, timeControl, side);
    }

    async join(ctx: HttpContext) {
        return games.join(ctx.params.id, this.identify(ctx));
    }

    async move({ params, identity, request }: HttpContext) {
        return games.move(params.id, identity, await request.validateUsing(moveValidator));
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

    private identify({ identity, response }: HttpContext) {
        if (identity.userId === null && identity.guestId === null) {
            identity.guestId = crypto.randomUUID();
            response.encryptedCookie(identityConfig.guestCookie, identity.guestId, {
                maxAge: identityConfig.guestDuration,
            });
        }

        return identity;
    }
}
