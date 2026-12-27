# chess-lib

A TypeScript chess library.

# Installation

```bash
npm install
npm run build
npm run start
```

# Usage

## Chess

### Import

```ts
import { chess } from "@primechess/chess-lib";
```

### Create a game

```ts
const game: Chess = chess.new();
```

To init a chess game from a FEN record, use `fromFen` :

```ts
const game: Chess = chess.fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
```

### Check if a move is legal

```ts
if (game.isLegalMove("e2", "e4")) {
    ...
}
```

### Play a move

```ts
game.tryMove("e2", "e4");
```

`tryMove` attempts to play a move.

| Parameter   | Type                         | Description                                              |
| ----------- | ---------------------------- | -------------------------------------------------------- |
| `from`      | `string`                     | **Required**. The starting square                        |
| `to`        | `string`                     | **Required**. The target square                          |
| `promotion` | `"q"`, `"r"`, `"b"` or `"n"` | The piece chosen when a pawn promotes. Defaults to `"q"` |

It returns :

- A `Move` object if the move was successfully played

- `null` if the move is illegal or cannot be played

```ts
const move: Move | null = game.tryMove("e2", "e4");
```

### Cancel the last move

```ts
game.cancelLastMove();
```

`cancelLastMove` undoes the last played move.

It returns :

- A `Move` object if the move was successfully removed

- `null` if there are no moves to undo

```ts
const lastMove: Move | null = game.cancelLastMove();
```

### Get the premoves

```ts
const premoves: LegalMoves = game.getPremoves();
```

`getPremoves` gives the squares that the pieces of the waiting player could reach after the opponent's move. It ignores the pieces in the way, so a premove can still be illegal when its turn comes.

### Get the captured pieces and the material advantage

```ts
const material: Material = game.getMaterial();
```

`getMaterial` counts the material of each player.

| Parameter       | Type     | Description                                                                |
| --------------- | -------- | -------------------------------------------------------------------------- |
| `halfmoveIndex` | `number` | The position to count, `0` being the initial one. Defaults to the last one |

It returns, for the colors `w` and `b` :

- `capturedPieces` : the opponent's pieces captured by the player, from the pawns to the queen

- `advantage` : the points of the player minus those of the opponent, promoted pieces included

### Find the opening

```ts
import { getOpening, type Opening } from "@primechess/chess-lib/openings";

const opening: Opening | null = getOpening(game.getHistory());
```

`getOpening` starts from the last position and goes back to the first known one, so it also finds the openings reached by another order of moves. It returns `null` when the game does not start from the standard position. The openings have their own entry point because their list is large.

```ts
{ eco: "B90", name: "Sicilian Defense: Najdorf Variation" }
```

The list comes from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0). To update it, download its `.tsv` files, then run `node scripts/generateOpenings.mjs <folder>`.

### Export the current position as a FEN record

```ts
const fen: string = game.toFen();
```

## Chessboard

### Import

```ts
import { chessboard } from "@primechess/chess-lib";
```

### Create a chessboard

```ts
const board: Chessboard = chessboard.new();
```

To init a chessboard from a piece placement field, use `fromFen` :

```ts
const board: Chessboard = chessboard.fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR");
```

# API

## Chess

```ts
interface Chess {
    players: Player[];
    getChessboard(): IChessboard;
    getLegalMoves(): LegalMoves;
    getPremoves(): LegalMoves;
    getHistory(): HistoryEntry[];
    getActivePlayerIndex(): number;
    getStatus(): GameStatus;
    hasMatingMaterial(color: string): boolean;
    getMaterial(halfmoveIndex?: number): Material;
    isLegalMove(from: string, to: string): boolean;
    tryMove(from: string, to: string, promotion?: PromotionPiece): Move | null;
    cancelLastMove(): Move | null;
    toFen(): string;
}
```

### new(): Chess

Creates a chess game from the standard chess initial position.

Returns `Chess`

### fromFen(fen: string): Chess

Creates a chess game from a given FEN record.

| Parameter | Type     | Description                |
| --------- | -------- | -------------------------- |
| `fen`     | `string` | **Required**. A FEN record |

Returns `Chess`

### fischerRandom(): Chess

Creates a Fischer Random chess game.

Returns `Chess`

### fischerRandomFromFen(fen: string): Chess

Creates a Fischer Random chess game from a given FEN record. Castling squares are deduced from the king and rooks positions.

| Parameter | Type     | Description                |
| --------- | -------- | -------------------------- |
| `fen`     | `string` | **Required**. A FEN record |

Returns `Chess`

### fischerRandomById(identifier: number | string): Chess

Creates a Fischer Random chess game from a given position identifier.

| Parameter    | Type                 | Description                                   |
| ------------ | -------------------- | --------------------------------------------- |
| `identifier` | `number` or `string` | **Required**. An identifier between 0 and 959 |

| ID  | Fen                                                      |
| --- | -------------------------------------------------------- |
| 000 | bbqnnrkr/pppppppp/8/8/8/8/PPPPPPPP/BBQNNRKR w KQkq - 0 1 |
| 001 | bqnbnrkr/pppppppp/8/8/8/8/PPPPPPPP/BQNBNRKR w KQkq - 0 1 |
| 002 | bqnnrbkr/pppppppp/8/8/8/8/PPPPPPPP/BQNNRBKR w KQkq - 0 1 |
| ... | ...                                                      |
| 518 | rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 |
| ... | ...                                                      |
| 959 | rkrnnqbb/pppppppp/8/8/8/8/PPPPPPPP/RKRNNQBB w KQkq - 0 1 |

- The identifier **518** refers to the standard chess initial position

Returns `Chess`

## Chessboard

```ts
interface Chessboard {
    ranks: string[];
    files: string[];
    getSquares(): Squares;
    setSquare(square: string, piece: Piece | null): void;
    fill(fen: string): void;
    carryOutMove(move: Move): void;
    undoMove(move: Move): void;
    toFen(): string;
}
```

### new(): Chessboard

Creates a chessboard from the standard chess initial position.

Returns `Chessboard`

### fromFen(fen: string): Chessboard

Creates a chessboard from a given piece placement field.

| Parameter | Type     | Description                           |
| --------- | -------- | ------------------------------------- |
| `fen`     | `string` | **Required**. A piece placement field |

Returns `Chessboard`

# Types

### Position

```ts
type Position = {
    x: number;
    y: number;
};
```

### Direction

```ts
type Direction = {
    dx: number;
    dy: number;
};
```

### Directions

```ts
const Directions = {
    Up: { dx: 0, dy: 1 },
    UpRight: { dx: 1, dy: 1 },
    Right: { dx: 1, dy: 0 },
    DownRight: { dx: 1, dy: -1 },
    Down: { dx: 0, dy: -1 },
    DownLeft: { dx: -1, dy: -1 },
    Left: { dx: -1, dy: 0 },
    UpLeft: { dx: -1, dy: 1 },
    UpUpRight: { dx: 1, dy: 2 },
    UpRightRight: { dx: 2, dy: 1 },
    DownRightRight: { dx: 2, dy: -1 },
    DownDownRight: { dx: 1, dy: -2 },
    DownDownLeft: { dx: -1, dy: -2 },
    DownLeftLeft: { dx: -2, dy: -1 },
    UpLeftLeft: { dx: -2, dy: 1 },
    UpUpLeft: { dx: -1, dy: 2 },
};
```

### HistoryEntry

```ts
type HistoryEntry = {
    fen: string;
    move: Move | null;
    checkedSquare: string | null;
};
```

### Player

```ts
type Player = {
    name: string;
    color: string;
    direction: Direction;
};
```

### Piece

```ts
type Piece = {
    color: string;
    name: string;
};
```

### Move

```ts
type Move = {
    algebraic?: string;
    fromPosition?: Position;
    toPosition?: Position;
    fromSquare: string;
    toSquare: string;
    captureSquare?: string | null;
    capturedPiece?: Piece | null;
    nestedMove?: Move | null;
    isPromoting?: boolean;
    promotion?: PromotionPiece;
};
```

### PromotionPiece

```ts
type PromotionPiece = "q" | "r" | "b" | "n";
```

### LegalMoves

```ts
interface LegalMoves {
    [from: string]: {
        [to: string]: boolean;
    };
}
```

### Squares

```ts
type Squares = Record<string, Piece | null>;
```
