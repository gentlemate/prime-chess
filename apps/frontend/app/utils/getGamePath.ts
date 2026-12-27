export default function (game: { type: "local" | "computer" | "online"; id: string }): string {
    return `/games/${game.type === "online" ? game.id : game.type}`;
}
