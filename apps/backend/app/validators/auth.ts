import vine, { SimpleMessagesProvider } from "@vinejs/vine";
import { startingRatings } from "@primechess/types";

export const registerValidator = vine.compile(
    vine.object({
        username: vine
            .string()
            .trim()
            .minLength(3)
            .maxLength(20)
            .regex(/^[a-zA-Z0-9_-]+$/)
            .unique({ table: "users", column: "username", caseInsensitive: true }),
        email: vine.string().trim().toLowerCase().maxLength(254).email().unique({ table: "users", column: "email" }),
        password: vine.string().minLength(8).maxLength(128),
        startingRating: vine.number().in([...startingRatings]),
        hasDemoGames: vine.boolean({ strict: true }).optional(),
    }),
);

registerValidator.messagesProvider = new SimpleMessagesProvider({
    required: "Fill in this field.",
    "username.minLength": "Use at least 3 characters.",
    "username.maxLength": "Use at most 20 characters.",
    "username.regex": "Use only letters, numbers, - and _.",
    "email.email": "Enter an email like name@example.com.",
    "password.minLength": "Use at least 8 characters.",
    "database.unique": "This {{ field }} is not available.",
});

export const loginValidator = vine.compile(
    vine.object({
        identifier: vine.string().trim().toLowerCase(),
        password: vine.string(),
    }),
);
