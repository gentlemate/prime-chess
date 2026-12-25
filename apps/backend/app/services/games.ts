import { GameService } from "#services/game_service";
import { TransmitTransport } from "#services/game_transport";

const games = new GameService(new TransmitTransport());

export default games;
