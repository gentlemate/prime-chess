import { BaseSchema } from "@adonisjs/lucid/schema";

export default class extends BaseSchema {
    protected tableName = "users";

    async up() {
        this.schema.alterTable(this.tableName, (table) => {
            table.string("username", 20).notNullable();
            table.integer("starting_rating").notNullable();
        });

        this.schema.raw("CREATE UNIQUE INDEX users_username_unique ON users (lower(username))");
    }

    async down() {
        this.schema.alterTable(this.tableName, (table) => {
            table.dropColumns("username", "starting_rating");
        });
    }
}
