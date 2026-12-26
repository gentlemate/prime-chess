import realtime from "#services/realtime";
import { throttle } from "#services/throttle";
import { Matchmaking } from "#services/matchmaking";
import { GameService } from "#services/game_service";
import { SocketTransport } from "#services/game_transport";
import { GameRepository } from "#services/game_repository";
import { RatingRepository } from "#services/rating_repository";

export const lobbyRoom = "lobby";

const publishOpenGames = throttle(async () => {
    const sockets = await realtime.local.in(lobbyRoom).fetchSockets();

    sockets.forEach((socket) => socket.emit("lobby:update", matchmaking.getOpenGames(socket.data.identity)));
}, 200);

const ratings = new RatingRepository();
const games = new GameService(new GameRepository(ratings), new SocketTransport(realtime));

export const matchmaking = new Matchmaking({
    findRating: (userId, category) => ratings.findValue(userId, category),
    createGame: (players, { variant, timeControl, isRated }) =>
        games.createMatch(players, variant, timeControl, isRated),
    notify: (seekerId, gameId) => realtime.to(seekerId).emit("matchmaking:found", gameId),
    onChange: () => publishOpenGames(),
});

export default games;
