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
        action: "Start searching",
    },
    {
        type: "friend" as OpponentType,
        name: "Friend",
        note: "Share a link",
        icon: markRaw(FaceSmile),
        action: "Create game",
    },
    {
        type: "computer" as OpponentType,
        name: "Computer",
        note: "Choose a level",
        icon: markRaw(MicrochipAi),
        action: "Start game",
    },
    {
        type: "local" as OpponentType,
        name: "Local",
        note: "Same screen",
        icon: markRaw(Desktop),
        action: "Start game",
    },
];
