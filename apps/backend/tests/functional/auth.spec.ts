import { test } from "@japa/runner";
import identityConfig from "#config/identity";
import limiter from "@adonisjs/limiter/services/main";
import testUtils from "@adonisjs/core/services/test_utils";

const { sessionCookie } = identityConfig;
const account = { username: "Alice_1", email: "Alice@Example.com", password: "password123", startingRating: 1600 };

test.group("Auth", (group) => {
    group.each.setup(() => testUtils.db().truncate());
    group.each.setup(() => limiter.clear());

    test("register then stay signed in", async ({ client, assert }) => {
        const response = await client.post("/auth/register").json(account);
        response.assertStatus(200);
        const me = await client
            .get("/auth/me")
            .withEncryptedCookie(sessionCookie, response.cookie(sessionCookie)!.value);

        assert.containsSubset(response.body().account, {
            username: "Alice_1",
            email: "alice@example.com",
            startingRating: 1600,
        });
        assert.notProperty(response.body().account, "password");
        assert.deepEqual(me.body(), response.body());
    });

    test("refuse invalid details", async ({ client, assert }) => {
        const invalid = [
            { username: "al" },
            { username: "alice smith" },
            { email: "alice" },
            { password: "short" },
            { startingRating: 2800 },
        ];
        for (const details of invalid) {
            const response = await client.post("/auth/register").json({ ...account, ...details });
            response.assertStatus(422);
            assert.equal(response.body().errors[0].field, Object.keys(details)[0]);
        }
    });

    test("refuse a username or an email already taken", async ({ client, assert }) => {
        await client.post("/auth/register").json(account);
        const response = await client.post("/auth/register").json({ ...account, username: "alice_1" });

        response.assertStatus(422);
        assert.deepEqual(
            response.body().errors.map((error: { message: string }) => error.message),
            ["This username is not available.", "This email is not available."],
        );
    });

    test("log in with an email or a username and the right password", async ({ client, assert }) => {
        await client.post("/auth/register").json(account);
        for (const identifier of [account.email, account.username, "ALICE_1"]) {
            const accepted = await client.post("/auth/login").json({ identifier, password: account.password });
            const refused = await client.post("/auth/login").json({ identifier, password: "wrong-password" });

            assert.equal(accepted.body().account.username, "Alice_1");
            refused.assertStatus(400);
            assert.isUndefined(refused.cookie(sessionCookie));
        }

        const unknown = await client.post("/auth/login").json({ identifier: "bob", password: account.password });
        unknown.assertStatus(400);
    });

    test("block an account after too many wrong passwords", async ({ client }) => {
        await client.post("/auth/register").json(account);
        for (let attempt = 0; attempt < 5; attempt++) {
            const refused = await client
                .post("/auth/login")
                .json({ identifier: account.username, password: "wrong-password" });
            refused.assertStatus(400);
        }

        for (const identifier of [account.username, account.email]) {
            const blocked = await client.post("/auth/login").json({ identifier, password: account.password });
            blocked.assertStatus(429);
        }

        const other = await client.post("/auth/login").json({ identifier: "bob", password: account.password });
        other.assertStatus(400);
    });

    test("limit the logins and the accounts created from one address", async ({ client }) => {
        for (const [path, limit] of [
            ["/auth/login", 20],
            ["/auth/register", 20],
        ] as const) {
            for (let attempt = 0; attempt < limit; attempt++) (await client.post(path).json({})).assertStatus(422);
            (await client.post(path).json({})).assertStatus(429);
        }
    });

    test("close the session when logging out", async ({ client, assert }) => {
        const response = await client.post("/auth/register").json(account);
        const session = response.cookie(sessionCookie)!.value;
        const logout = await client.post("/auth/logout").withEncryptedCookie(sessionCookie, session);
        const me = await client.get("/auth/me").withEncryptedCookie(sessionCookie, session);

        logout.assertStatus(204);
        assert.isNull(me.body().account);
    });
});
