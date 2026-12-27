import type { EngineLine, EngineRequest, EngineResult } from "~/types/Engine";

interface PendingAnswer {
    lines: string[];
    isLast: (line: string) => boolean;
    resolve: (lines: string[]) => void;
    reject: (error: Error) => void;
}

const enginePath = "/stockfish/stockfish-19-lite-single.js";
const startTimeout = 30000;

export class StockfishService {
    private static worker: Worker | null = null;
    private static starting: Promise<void> | null = null;
    private static pendingAnswer: PendingAnswer | null = null;
    private static lastSearch: Promise<unknown> = Promise.resolve();

    static start(): Promise<void> {
        this.starting ??= this.open().catch((error) => {
            this.stop(error);
            throw error;
        });

        return this.starting;
    }

    static search(request: EngineRequest, signal?: AbortSignal): Promise<EngineResult> {
        const search = this.lastSearch.then(() => this.run(request, signal));
        this.lastSearch = search.catch(() => null);

        return search;
    }

    private static async open(): Promise<void> {
        const worker = new Worker(enginePath);
        this.worker = worker;

        worker.onmessage = ({ data }: MessageEvent<string>) => {
            String(data)
                .split("\n")
                .forEach((line) => this.receive(line));
        };
        worker.onerror = () => this.stop(new Error("The engine stopped."));

        const timeout = setTimeout(() => this.stop(new Error("The engine did not start.")), startTimeout);

        try {
            await this.ask("uci", (line) => line === "uciok");
        } finally {
            clearTimeout(timeout);
        }
    }

    private static async run(request: EngineRequest, signal?: AbortSignal): Promise<EngineResult> {
        await this.start();
        signal?.throwIfAborted();

        const { fen, moves = [], isFischerRandom, lineCount = 1, elo = null, depth, time } = request;
        const position: string = `position fen ${fen}${moves.length > 0 ? ` moves ${moves.join(" ")}` : ""}`;
        const limits: string[] = [depth ? `depth ${depth}` : "", time ? `movetime ${time}` : ""].filter(Boolean);

        this.send(`setoption name UCI_Chess960 value ${isFischerRandom}`);
        this.send(`setoption name MultiPV value ${lineCount}`);
        this.send(`setoption name UCI_LimitStrength value ${elo !== null}`);
        if (elo !== null) this.send(`setoption name UCI_Elo value ${elo}`);
        this.send(position);

        const stopSearch = (): void => this.send("stop");
        signal?.addEventListener("abort", stopSearch, { once: true });

        try {
            const answer: string[] = await this.ask(`go ${limits.join(" ")}`, (line) => line.startsWith("bestmove"));
            signal?.throwIfAborted();

            return parseAnswer(answer);
        } finally {
            signal?.removeEventListener("abort", stopSearch);
        }
    }

    private static ask(command: string, isLast: (line: string) => boolean): Promise<string[]> {
        return new Promise((resolve, reject) => {
            this.pendingAnswer = { lines: [], isLast, resolve, reject };
            this.send(command);
        });
    }

    private static receive(line: string): void {
        const answer = this.pendingAnswer;
        if (!answer) return;

        answer.lines.push(line);
        if (!answer.isLast(line)) return;

        this.pendingAnswer = null;
        answer.resolve(answer.lines);
    }

    private static send(command: string): void {
        this.worker?.postMessage(command);
    }

    private static stop(error: Error): void {
        const answer = this.pendingAnswer;

        this.worker?.terminate();
        this.worker = null;
        this.starting = null;
        this.pendingAnswer = null;
        answer?.reject(error);
    }
}

function parseAnswer(answer: string[]): EngineResult {
    const lines: EngineLine[] = [];

    for (const text of answer) {
        const match = text.match(/ multipv (\d+) score (cp|mate) (-?\d+) (?!lowerbound|upperbound).* pv (.+)$/);
        if (!match) continue;

        const [, index, unit, value, moves] = match;
        lines[Number(index) - 1] = {
            centipawns: unit === "cp" ? Number(value) : null,
            mate: unit === "mate" ? Number(value) : null,
            moves: moves!.trim().split(" "),
        };
    }

    const bestMove: string | undefined = answer.at(-1)?.split(" ")[1];

    return { bestMove: !bestMove || bestMove === "(none)" ? null : bestMove, lines };
}
