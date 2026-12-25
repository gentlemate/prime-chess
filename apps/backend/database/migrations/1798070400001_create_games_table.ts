import { BaseSchema } from "@adonisjs/lucid/schema";

export default class extends BaseSchema {
    protected tableName = "games";

    async up() {
        this.schema.createTable(this.tableName, (table) => {
            table.uuid("id").primary();
            table.smallint("variant").notNullable();
            table.string("initial_fen").notNullable();
            table.jsonb("moves").notNullable();
            table.integer("initial_time").nullable();
            table.integer("increment").nullable();

            table.integer("white_user_id").nullable().references("id").inTable("users").onDelete("SET NULL").index();
            table.integer("black_user_id").nullable().references("id").inTable("users").onDelete("SET NULL").index();
            table.uuid("white_guest_id").nullable();
            table.uuid("black_guest_id").nullable();

            table.integer("white_time").nullable();
            table.integer("black_time").nullable();
            table.smallint("draw_offer_index").nullable();

            table.string("status").notNullable();
            table.string("winner", 1).nullable();
            table.string("draw_reason").nullable();

            table.timestamp("created_at").notNullable();
            table.timestamp("updated_at").notNullable();
            table.timestamp("started_at").nullable();
            table.timestamp("ended_at").nullable();
        });
    }

    async down() {
        this.schema.dropTable(this.tableName);
    }
}
