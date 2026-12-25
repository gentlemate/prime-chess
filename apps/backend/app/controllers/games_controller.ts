import games from "#services/games";
import { Exception } from "@adonisjs/core/exceptions";
import type { HttpContext } from "@adonisjs/core/http";
import { createGameValidator, moveValidator } from "#validators/game";

export default class GamesController {
    async create(ctx: HttpContext) {
        const uid = this.getUid(ctx);
        const { variant, timeControl } = await ctx.request.validateUsing(createGameValidator);

        return games.create(uid, variant, timeControl);
    }

    async join(ctx: HttpContext) {
        return games.join(ctx.params.id, this.getUid(ctx));
    }

    async move(ctx: HttpContext) {
        const uid = this.getUid(ctx);

        return games.move(ctx.params.id, uid, await ctx.request.validateUsing(moveValidator));
    }

    async resign(ctx: HttpContext) {
        return games.resign(ctx.params.id, this.getUid(ctx));
    }

    async offerDraw(ctx: HttpContext) {
        return games.offerDraw(ctx.params.id, this.getUid(ctx));
    }

    async declineDraw(ctx: HttpContext) {
        return games.declineDraw(ctx.params.id, this.getUid(ctx));
    }

    private getUid({ request }: HttpContext): string {
        const uid = request.header("x-uid");
        if (!uid) throw new Exception("Missing UID", { status: 401 });

        return uid;
    }
}
