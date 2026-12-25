import { GameService } from "#services/game_service";
import { GameRepository } from "#services/game_repository";
import { TransmitTransport } from "#services/game_transport";

const games = new GameService(new GameRepository(), new TransmitTransport());

export default games;
