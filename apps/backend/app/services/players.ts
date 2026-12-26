import { PlayerRepository } from "#services/player_repository";
import { RatingRepository } from "#services/rating_repository";

export const ratings = new RatingRepository();

const players = new PlayerRepository(ratings);

export default players;
