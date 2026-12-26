import realtime from "#services/realtime";
import { ratings } from "#services/players";
import { throttle } from "#services/throttle";
import { Matchmaking } from "#services/matchmaking";
import { GameService } from "#services/game_service";
import { SocketTransport } from "#services/game_transport";
import { GameRepository } from "#services/game_repository";

export const lobbyRoom = "lobby";
export const liveRoom = "live";

const publishLiveGames = throttle(() => {
    if (realtime.of("/").adapter.rooms.has(liveRoom)) realtime.to(liveRoom).emit("live:update", games.getLiveGames());
}, 400);

const publishOpenGames = throttle(async () => {
    const sockets = await realtime.local.in(lobbyRoom).fetchSockets();

    sockets.forEach((socket) => socket.emit("lobby:update", matchmaking.getOpenGames(socket.data.identity)));
}, 200);

const games = new GameService(new GameRepository(ratings), new SocketTransport(realtime), publishLiveGames);

export const matchmaking = new Matchmaking({
    findRating: (userId, category) => ratings.findValue(userId, category),
    createGame: (players, { variant, timeControl, isRated }) =>
        games.createMatch(players, variant, timeControl, isRated),
    notify: (seekerId, gameId) => realtime.to(seekerId).emit("matchmaking:found", gameId),
    onChange: () => publishOpenGames(),
});

export default games;
