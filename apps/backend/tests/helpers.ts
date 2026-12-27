import User from "#models/user";
import identityConfig from "#config/identity";
import type { ApiClient } from "@japa/api-client";
import type { SideChoice } from "@primechess/types";

export interface Player {
    cookie: string;
    value: string;
}

const guest = (value: string): Player => ({ cookie: identityConfig.guestCookie, value });

export const white = guest("11111111-1111-4111-8111-111111111111");
export const black = guest("22222222-2222-4222-8222-222222222222");
export const stranger = guest("33333333-3333-4333-8333-333333333333");

export const post = (client: ApiClient, path: string, { cookie, value }: Player, body: object = {}) =>
    client.post(path).withEncryptedCookie(cookie, value).json(body);

export const createUser = async (username: string): Promise<{ user: User; player: Player }> => {
    const user = await User.create({
        username,
        email: `${username}@example.com`,
        password: "password123",
        startingRating: 1200,
    });
    const token = await User.accessTokens.create(user);

    return { user, player: { cookie: identityConfig.sessionCookie, value: token.value!.release() } };
};

export const createGame = async (
    client: ApiClient,
    timeControl: object | null = null,
    player: Player = white,
    side: SideChoice = "white",
): Promise<string> => {
    const response = await post(client, "/games/create", player, { variant: 0, timeControl, side });
    return response.body().gameId;
};

export const startGame = async (
    client: ApiClient,
    timeControl: object | null = null,
    players: Player[] = [white, black],
): Promise<string> => {
    const gameId = await createGame(client, timeControl, players[0]);
    await post(client, `/games/${gameId}/join`, players[1]);
    return gameId;
};

export const fiveMoves: string[] = ["a", "b", "c", "d", "e"].flatMap((file) => [
    `${file}2${file}3`,
    `${file}7${file}6`,
]);

export const play = async (client: ApiClient, gameId: string, moves: string[], players: Player[] = [white, black]) => {
    for (const [index, move] of moves.entries()) {
        const response = await post(client, `/games/${gameId}/move`, players[index % 2], {
            from: move.slice(0, 2),
            to: move.slice(2),
        });
        response.assertStatus(200);
    }
};
