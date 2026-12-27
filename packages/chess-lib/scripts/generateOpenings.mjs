import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chess } from "../dist/index.js";

const folder = process.argv[2];

if (!folder) {
    console.error("Usage: node scripts/generateOpenings.mjs <folder of the lichess-org/chess-openings files>");
    process.exit(1);
}

const fens = new Map([["", chess.new().toFen()]]);
const openings = {};

function play(fen, algebraic) {
    const game = chess.fromFen(fen);
    const target = algebraic.match(/[a-h][1-8](?=[+#=]|$)/)?.[0];

    for (const [from, squares] of Object.entries(game.getLegalMoves())) {
        for (const to of Object.keys(squares)) {
            if (target && to !== target) continue;

            const move = game.tryMove(from, to);
            if (!move) continue;
            if (move.algebraic === algebraic) return game.toFen();

            game.cancelLastMove();
        }
    }

    throw new Error(`${algebraic} is not legal in ${fen}`);
}

for (const file of ["a", "b", "c", "d", "e"]) {
    const [, ...lines] = readFileSync(join(folder, `${file}.tsv`), "utf8")
        .trim()
        .split(/\r?\n/);

    for (const line of lines) {
        const [eco, name, pgn] = line.split("\t");
        let path = "";

        for (const algebraic of pgn.split(" ").filter((word) => !word.endsWith("."))) {
            const nextPath = `${path} ${algebraic}`;
            if (!fens.has(nextPath)) fens.set(nextPath, play(fens.get(path), algebraic));

            path = nextPath;
        }

        const position = fens.get(path).split(" ").slice(0, 3).join(" ");
        if (openings[position]) console.log(`${eco} ${name} replaces ${openings[position]}`);

        openings[position] = `${eco} ${name}`;
    }
}

writeFileSync(new URL("../src/openings/openings.json", import.meta.url), `${JSON.stringify(openings, null, 4)}\n`);
console.log(`${Object.keys(openings).length} openings`);
