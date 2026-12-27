import { chess } from "@primechess/chess-lib";
import { ChessVariant } from "@primechess/types";
import { BaseSchema } from "@adonisjs/lucid/schema";
import { getOpening } from "@primechess/chess-lib/openings";

export default class extends BaseSchema {
    protected tableName = "games";

    async up() {
        this.schema.alterTable(this.tableName, (table) => {
            table.jsonb("opening").nullable();
        });

        this.defer(async (db) => {
            const games = await db
                .from(this.tableName)
                .select("id", "initial_fen", "moves")
                .where("variant", ChessVariant.Standard);

            for (const { id, initial_fen: initialFen, moves } of games) {
                const game = chess.fromFen(initialFen);
                for (const { from, to, promotion } of moves) game.tryMove(from, to, promotion);

                const opening = getOpening(game.getHistory());
                if (opening) {
                    await db
                        .from(this.tableName)
                        .where("id", id)
                        .update({ opening: JSON.stringify(opening) });
                }
            }
        });
    }

    async down() {
        this.schema.alterTable(this.tableName, (table) => {
            table.dropColumn("opening");
        });
    }
}
