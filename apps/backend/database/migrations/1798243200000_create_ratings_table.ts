import { BaseSchema } from "@adonisjs/lucid/schema";

export default class extends BaseSchema {
    protected tableName = "ratings";

    async up() {
        this.schema.createTable(this.tableName, (table) => {
            table.increments("id");
            table.integer("user_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
            table.string("category", 10).notNullable();
            table.double("value").notNullable();
            table.double("deviation").notNullable();
            table.double("volatility").notNullable();
            table.integer("game_count").notNullable();
            table.timestamp("created_at").notNullable();
            table.timestamp("updated_at").notNullable();
            table.unique(["user_id", "category"]);
            table.index(["category", "value"]);
        });
    }

    async down() {
        this.schema.dropTable(this.tableName);
    }
}
