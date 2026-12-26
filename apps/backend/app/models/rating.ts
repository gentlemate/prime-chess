import { DateTime } from "luxon";
import User from "#models/user";
import type { SpeedCategory } from "@primechess/types";
import { BaseModel, belongsTo, column } from "@adonisjs/lucid/orm";
import type { BelongsTo } from "@adonisjs/lucid/types/relations";

export default class Rating extends BaseModel {
    @column({ isPrimary: true })
    declare id: number;

    @column()
    declare userId: number;

    @column()
    declare category: SpeedCategory;

    @column()
    declare value: number;

    @column()
    declare deviation: number;

    @column()
    declare volatility: number;

    @column()
    declare gameCount: number;

    @column.dateTime({ autoCreate: true })
    declare createdAt: DateTime;

    @column.dateTime({ autoCreate: true, autoUpdate: true })
    declare updatedAt: DateTime;

    @belongsTo(() => User)
    declare user: BelongsTo<typeof User>;
}
