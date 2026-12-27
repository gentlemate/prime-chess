<script setup lang="ts">
import type { Direction, LegalMoves, Move, Piece, Squares } from "@primechess/chess-lib";
import type { PromotionPiece } from "@primechess/types";

const props = withDefaults(
    defineProps<{
        rows: string[];
        columns: string[];
        squares: Squares;
        playerInFrontDirection: Direction;
        legalMoves?: LegalMoves;
        canMove?: boolean;
        activeMove?: Move | null;
        checkedSquare?: string | null;
        isInteractive?: boolean;
    }>(),
    {
        legalMoves: () => ({}),
        canMove: false,
        activeMove: null,
        checkedSquare: null,
        isInteractive: true,
    },
);

const emit = defineEmits<{
    (e: "tryMove", from: string, to: string, promotion?: PromotionPiece): void;
}>();

const boardEl = ref<HTMLElement | null>(null);
const fromSquare = ref<string | null>(null);
const promotion = ref<{ from: string; to: string; color: string; columnIndex: number; isAtTop: boolean } | null>(null);

const { isAutoQueenEnabled } = useSettings();
const { skipNextAnimation } = usePieceAnimation(
    boardEl,
    () => props.squares,
    () => props.activeMove,
);

const gridStyle = computed(() => ({
    gridTemplateColumns: `repeat(${props.columns.length}, ${100 / props.columns.length}%)`,
    gridTemplateRows: `repeat(${props.rows.length}, ${100 / props.rows.length}%)`,
}));

const getSquareName = (column: string, row: string): string =>
    props.playerInFrontDirection.dy === 0 ? row + column : column + row;

const isDarkSquare = (x: number, y: number): boolean =>
    props.playerInFrontDirection.dy === 0 ? (x + y) % 2 === 0 : (x + y) % 2 !== 0;

const isLegalSquare = (square: string): boolean => {
    if (!props.canMove) return false;
    if (!fromSquare.value) return false;
    return !!props.legalMoves[fromSquare.value]?.[square];
};

const isActiveSquare = (square: string): boolean => {
    if (!props.activeMove) return false;
    return square === props.activeMove.fromSquare || square === props.activeMove.toSquare;
};

const isCheckedSquare = (square: string): boolean => {
    return square === props.checkedSquare;
};

const requestMove = (from: string, to: string): boolean => {
    const piece: Piece | null = props.squares[from] ?? null;
    const rowIndex: number = props.rows.findIndex((row) =>
        props.columns.some((column) => getSquareName(column, row) === to),
    );

    if (piece?.name === "p" && (rowIndex === 0 || rowIndex === props.rows.length - 1)) {
        if (isAutoQueenEnabled()) {
            emit("tryMove", from, to, "q");
            return true;
        }

        promotion.value = {
            from,
            to,
            color: piece.color,
            columnIndex: props.columns.findIndex((column) => getSquareName(column, props.rows[rowIndex]!) === to),
            isAtTop: rowIndex === 0,
        };
        return false;
    }

    emit("tryMove", from, to);
    return true;
};

const choosePromotion = (piece: PromotionPiece): void => {
    if (promotion.value) emit("tryMove", promotion.value.from, promotion.value.to, piece);
    promotion.value = null;
};

watch(
    () => [props.canMove, props.squares, props.rows],
    () => {
        promotion.value = null;
    },
);

const onSquareClick = (square: string): void => {
    if (!props.canMove) {
        return;
    }

    if (!fromSquare.value) {
        const piece: Piece | null = props.squares[square] ?? null;
        if (!piece) return;
        fromSquare.value = square;
        return;
    }

    if (fromSquare.value === square) {
        fromSquare.value = null;
        return;
    }

    if (isLegalSquare(square)) {
        requestMove(fromSquare.value, square);
        fromSquare.value = null;
    } else {
        const piece: Piece | null = props.squares[square] ?? null;
        fromSquare.value = piece ? square : null;
    }
};

const onDragStart = (from: string): void => {
    fromSquare.value = from;
};

const onDragEnd = (from: string, to: string | null): void => {
    if (!to) {
        fromSquare.value = null;
        return;
    }

    if (isLegalSquare(to)) {
        if (requestMove(from, to)) skipNextAnimation(to);
    }

    fromSquare.value = null;
};
</script>

<template>
    <div data-chessboard ref="boardEl" class="relative isolate grid aspect-square h-full w-full" :style="gridStyle">
        <template v-for="(row, y) in rows" :key="row">
            <template v-for="(column, x) in columns" :key="column">
                <Square
                    :name="getSquareName(column, row)"
                    :piece="squares[getSquareName(column, row)] ?? null"
                    :isDark="isDarkSquare(x, y)"
                    :isLegal="isLegalSquare(getSquareName(column, row))"
                    :isActive="isActiveSquare(getSquareName(column, row))"
                    :isChecked="isCheckedSquare(getSquareName(column, row))"
                    :isDraggable="isInteractive && canMove && !!legalMoves[getSquareName(column, row)]"
                    @click="onSquareClick(getSquareName(column, row))"
                    @drag-start="onDragStart"
                    @drag-end="onDragEnd"
                />
            </template>
        </template>
        <PromotionPicker
            v-if="promotion"
            :color="promotion.color"
            :column-index="promotion.columnIndex"
            :column-count="columns.length"
            :is-at-top="promotion.isAtTop"
            @choose="choosePromotion"
            @cancel="promotion = null"
        />
    </div>
</template>
