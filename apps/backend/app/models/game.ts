import { DateTime } from "luxon";
import User from "#models/user";
import type { StoredMove } from "../types/game.js";
import type { Opening } from "@primechess/chess-lib/openings";
import type { ChessVariant, GameEnd, SessionPlayer, SpeedCategory } from "@primechess/types";
import { BaseModel, belongsTo, column } from "@adonisjs/lucid/orm";
import type { BelongsTo } from "@adonisjs/lucid/types/relations";

export default class Game extends BaseModel {
    static selfAssignPrimaryKey = true;

    @column({ isPrimary: true })
    declare id: string;

    @column()
    declare variant: ChessVariant;

    @column()
    declare initialFen: string;

    @column({ prepare: (moves: StoredMove[]) => JSON.stringify(moves) })
    declare moves: StoredMove[];

    @column({ prepare: (opening: Opening | null) => opening && JSON.stringify(opening) })
    declare opening: Opening | null;

    @column()
    declare initialTime: number | null;

    @column()
    declare increment: number | null;

    @column()
    declare whiteUserId: number | null;

    @column()
    declare blackUserId: number | null;

    @column()
    declare whiteGuestId: string | null;

    @column()
    declare blackGuestId: string | null;

    @column()
    declare whiteTime: number | null;

    @column()
    declare blackTime: number | null;

    @column()
    declare drawOfferIndex: number | null;

    @column()
    declare status: "ongoing" | "aborted" | GameEnd["state"];

    @column()
    declare winner: "w" | "b" | null;

    @column()
    declare drawReason: string | null;

    @column()
    declare isPublic: boolean;

    @column()
    declare ratingCategory: SpeedCategory | null;

    @column()
    declare whiteRating: number | null;

    @column()
    declare blackRating: number | null;

    @column()
    declare whiteRatingChange: number | null;

    @column()
    declare blackRatingChange: number | null;

    @column.dateTime({ autoCreate: true })
    declare createdAt: DateTime;

    @column.dateTime({ autoCreate: true, autoUpdate: true })
    declare updatedAt: DateTime;

    @column.dateTime()
    declare startedAt: DateTime | null;

    @column.dateTime()
    declare endedAt: DateTime | null;

    @belongsTo(() => User, { foreignKey: "whiteUserId" })
    declare whiteUser: BelongsTo<typeof User>;

    @belongsTo(() => User, { foreignKey: "blackUserId" })
    declare blackUser: BelongsTo<typeof User>;

    getPlayers(): SessionPlayer[] {
        return [
            {
                username: this.whiteUser?.username ?? null,
                rating: this.whiteRating,
                ratingChange: this.whiteRatingChange,
            },
            {
                username: this.blackUser?.username ?? null,
                rating: this.blackRating,
                ratingChange: this.blackRatingChange,
            },
        ];
    }
}
