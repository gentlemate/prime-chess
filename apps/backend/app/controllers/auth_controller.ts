import User from "#models/user";
import identityConfig from "#config/identity";
import { ensureIdentity } from "#services/identity";
import type { Account } from "@primechess/types";
import type { HttpContext } from "@adonisjs/core/http";
import { loginValidator, registerValidator } from "#validators/auth";

export default class AuthController {
    async register(ctx: HttpContext) {
        const user = await User.create(await ctx.request.validateUsing(registerValidator));

        return this.openSession(ctx, user);
    }

    async login(ctx: HttpContext) {
        const { identifier, password } = await ctx.request.validateUsing(loginValidator);
        const user = await User.query()
            .where("email", identifier)
            .orWhereRaw("lower(username) = ?", [identifier])
            .first();

        return this.openSession(ctx, await User.verifyCredentials(user?.email ?? identifier, password));
    }

    async logout({ auth, response }: HttpContext) {
        const user = auth.user;
        if (user) await User.accessTokens.delete(user, user.currentAccessToken.identifier);

        response.clearCookie(identityConfig.sessionCookie);
        return response.noContent();
    }

    async guest(ctx: HttpContext) {
        const isNew = ctx.identity.userId === null && ctx.identity.guestId === null;
        ensureIdentity(ctx);

        return { isNew };
    }

    async me({ auth }: HttpContext) {
        return { account: auth.user ? this.serialize(auth.user) : null };
    }

    private async openSession({ response }: HttpContext, user: User) {
        const { sessionCookie, sessionDuration } = identityConfig;
        const token = await User.accessTokens.create(user, ["*"], { expiresIn: sessionDuration });
        response.encryptedCookie(sessionCookie, token.value!.release(), { maxAge: sessionDuration });

        return { account: this.serialize(user) };
    }

    private serialize({ id, username, email, startingRating }: User): Account {
        return { id, username, email, startingRating };
    }
}
