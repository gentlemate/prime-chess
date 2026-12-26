import { BaseSchema } from "@adonisjs/lucid/schema";

export default class extends BaseSchema {
    protected tableName = "games";

    async up() {
        this.schema.alterTable(this.tableName, (table) => {
            table.string("rating_category", 10).nullable();
            table.integer("white_rating").nullable();
            table.integer("black_rating").nullable();
            table.integer("white_rating_change").nullable();
            table.integer("black_rating_change").nullable();
        });
    }

    async down() {
        this.schema.alterTable(this.tableName, (table) => {
            table.dropColumns(
                "rating_category",
                "white_rating",
                "black_rating",
                "white_rating_change",
                "black_rating_change",
            );
        });
    }
}
