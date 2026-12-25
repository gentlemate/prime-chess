import realtime from "#services/realtime";
import { GameService } from "#services/game_service";
import { SocketTransport } from "#services/game_transport";
import { GameRepository } from "#services/game_repository";

const games = new GameService(new GameRepository(), new SocketTransport(realtime));

export default games;
