import User from "#models/user";
import demoGames from "#services/demo_games";
import identityConfig from "#config/identity";
import db from "@adonisjs/lucid/services/db";
import { ensureIdentity } from "#services/identity";
import limiter from "@adonisjs/limiter/services/main";
import type { Account } from "@primechess/types";
import type { HttpContext } from "@adonisjs/core/http";
import { loginValidator, registerValidator } from "#validators/auth";

const failedLogins = { requests: 5, duration: "15 mins", blockDuration: "15 mins" };

export default class AuthController {
    async register(ctx: HttpContext) {
        const { hasDemoGames, ...details } = await ctx.request.validateUsing(registerValidator);
        const user = await db.transaction(async (client) => {
            const createdUser = await User.create(details, { client });
            if (hasDemoGames) await demoGames.fillAccount(createdUser, client);

            return createdUser;
        });

        return this.openSession(ctx, user);
    }

    async login(ctx: HttpContext) {
        const { identifier, password } = await ctx.request.validateUsing(loginValidator);
        const user = await User.query()
            .where("email", identifier)
            .orWhereRaw("lower(username) = ?", [identifier])
            .first();

        const [error, verifiedUser] = await limiter
            .use(failedLogins)
            .penalize(`login_${ctx.request.ip()}_${user?.id ?? identifier}`, () =>
                User.verifyCredentials(user?.email ?? identifier, password),
            );
        if (error) throw error;

        return this.openSession(ctx, verifiedUser);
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
