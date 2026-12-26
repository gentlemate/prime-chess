import identityConfig from "#config/identity";
import type { Identity } from "../types/game.js";
import type { HttpContext } from "@adonisjs/core/http";

export const ensureIdentity = ({ identity, response }: HttpContext): Identity => {
    if (identity.userId === null && identity.guestId === null) {
        identity.guestId = crypto.randomUUID();
        response.encryptedCookie(identityConfig.guestCookie, identity.guestId, {
            maxAge: identityConfig.guestDuration,
        });
    }

    return identity;
};
