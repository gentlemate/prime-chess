import Desktop from "@primeicons/vue/desktop";
import FaceSmile from "@primeicons/vue/face-smile";
import MicrochipAi from "@primeicons/vue/microchip-ai";
import Users from "@primeicons/vue/users";

export type OpponentType = "local" | "friend" | "anybody" | "computer";

export const opponents = [
    {
        type: "anybody" as OpponentType,
        name: "Anybody",
        note: "Find an opponent",
        icon: markRaw(Users),
        isAvailable: true,
        heading: "Play anybody",
        description: "We pair you with a player who picked the same settings. Sides are random.",
        action: "Start searching",
    },
    {
        type: "friend" as OpponentType,
        name: "Friend",
        note: "Share a link",
        icon: markRaw(FaceSmile),
        isAvailable: true,
        heading: "Invite a friend",
        description: "Create the game, then send your friend the link. The game starts as soon as they join.",
        action: "Create game",
    },
    {
        type: "local" as OpponentType,
        name: "Local",
        note: "Same screen",
        icon: markRaw(Desktop),
        isAvailable: true,
        heading: "Play on this screen",
        description: "White and Black take turns on the same board.",
        action: "Start game",
    },
    {
        type: "computer" as OpponentType,
        name: "Computer",
        note: "Choose a level",
        icon: markRaw(MicrochipAi),
        isAvailable: true,
        heading: "Play the computer",
        description: "Stockfish runs in your browser. Level 1 makes many mistakes, level 10 plays at full strength.",
        action: "Start game",
    },
];
