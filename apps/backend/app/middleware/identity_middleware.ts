import identityConfig from "#config/identity";
import type { Identity } from "../types/game.js";
import type { HttpContext } from "@adonisjs/core/http";
import type { NextFn } from "@adonisjs/core/types/http";

export default class IdentityMiddleware {
    async handle(ctx: HttpContext, next: NextFn) {
        ctx.identity = { guestId: ctx.request.encryptedCookie(identityConfig.guestCookie) ?? null };

        return next();
    }
}

declare module "@adonisjs/core/http" {
    export interface HttpContext {
        identity: Identity;
    }
}
