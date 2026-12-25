import identityConfig from "#config/identity";
import type { Identity } from "../types/game.js";
import type { HttpContext } from "@adonisjs/core/http";
import type { NextFn } from "@adonisjs/core/types/http";

export default class IdentityMiddleware {
    async handle(ctx: HttpContext, next: NextFn) {
        const { auth, request, response } = ctx;
        const token = request.encryptedCookie(identityConfig.sessionCookie);

        if (token) {
            request.headers().authorization = `Bearer ${token}`;
            if (!(await auth.check())) response.clearCookie(identityConfig.sessionCookie);
        }

        ctx.identity = {
            userId: auth.user?.id ?? null,
            guestId: request.encryptedCookie(identityConfig.guestCookie) ?? null,
            username: auth.user?.username ?? null,
        };

        return next();
    }
}

declare module "@adonisjs/core/http" {
    export interface HttpContext {
        identity: Identity;
    }
}
