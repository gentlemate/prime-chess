<script setup lang="ts">
import type { Direction, LegalMoves, Move, Piece, Squares } from "@primechess/chess-lib";
import type { PromotionPiece } from "@primechess/types";
import type { Premove } from "~/types/ChessGame";

const props = withDefaults(
    defineProps<{
        rows: string[];
        columns: string[];
        squares: Squares;
        playerInFrontDirection: Direction;
        legalMoves?: LegalMoves;
        canMove?: boolean;
        premoves?: LegalMoves;
        premove?: Premove | null;
        arrow?: { from: string; to: string } | null;
        activeMove?: Move | null;
        checkedSquare?: string | null;
        winner?: string | null;
        isInteractive?: boolean;
    }>(),
    {
        legalMoves: () => ({}),
        canMove: false,
        premoves: () => ({}),
        premove: null,
        arrow: null,
        activeMove: null,
        checkedSquare: null,
        winner: null,
        isInteractive: true,
    },
);

const emit = defineEmits<{
    (e: "tryMove", from: string, to: string, promotion?: PromotionPiece): void;
    (e: "premove", from: string, to: string): void;
    (e: "cancelPremove"): void;
}>();

const boardEl = ref<HTMLElement | null>(null);
const fromSquare = ref<string | null>(null);
const hoveredSquare = ref<string | null>(null);
const promotion = ref<{ from: string; to: string; color: string; columnIndex: number; isAtTop: boolean } | null>(null);

const { isAutoQueenEnabled, isPremoveGhostEnabled } = useSettings();
const { animateDrop } = usePieceAnimation(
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

const availableMoves = computed<LegalMoves>(() => (props.canMove ? props.legalMoves : props.premoves));

const isLegalSquare = (square: string): boolean => {
    if (!fromSquare.value) return false;
    return !!availableMoves.value[fromSquare.value]?.[square];
};

const isSelectedSquare = (square: string): boolean => {
    if (square !== fromSquare.value) return false;

    const movableSquare: string | undefined = Object.keys(availableMoves.value)[0];
    return movableSquare !== undefined && props.squares[square]?.color === props.squares[movableSquare]?.color;
};

const isPremoveSquare = (square: string): boolean => {
    return square === props.premove?.from || square === props.premove?.to;
};

const getGhostPiece = (square: string): Piece | null => {
    if (!isPremoveGhostEnabled() || !props.premove || square !== props.premove.to || square === fromSquare.value)
        return null;
    return props.squares[props.premove.from] ?? null;
};

const isActiveSquare = (square: string): boolean => {
    if (!props.activeMove) return false;
    return square === props.activeMove.fromSquare || square === props.activeMove.toSquare;
};

const isCheckedSquare = (square: string): boolean => {
    return square === props.checkedSquare;
};

const isKingSquare = (square: string, isWinner: boolean): boolean => {
    const piece: Piece | null = props.squares[square] ?? null;
    return !!props.winner && piece?.name === "k" && (piece.color === props.winner) === isWinner;
};

const requestMove = (from: string, to: string): boolean => {
    if (!props.canMove) {
        emit("premove", from, to);
        return false;
    }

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

const onSelect = (square: string): void => {
    if (props.premove) emit("cancelPremove");

    if (!props.canMove && Object.keys(props.premoves).length === 0) {
        fromSquare.value = null;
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

const onContextMenu = (event: MouseEvent): void => {
    if (!props.isInteractive) return;

    event.preventDefault();
    if (props.premove) emit("cancelPremove");
    fromSquare.value = null;
};

const onDragStart = (from: string): void => {
    fromSquare.value = from;
    hoveredSquare.value = null;
};

const onDragMove = (to: string | null): void => {
    hoveredSquare.value = to;
};

const onDragEnd = (from: string, to: string | null): void => {
    hoveredSquare.value = null;
    if (to === from) return;

    if (!to) {
        fromSquare.value = null;
        return;
    }

    if (isLegalSquare(to)) {
        if (requestMove(from, to)) animateDrop(from);
    }

    fromSquare.value = null;
};
</script>

<template>
    <div
        data-chessboard
        ref="boardEl"
        :class="['relative isolate grid aspect-square h-full w-full', { 'touch-none': isInteractive }]"
        :style="gridStyle"
        @contextmenu.capture="onContextMenu"
    >
        <template v-for="(row, y) in rows" :key="row">
            <template v-for="(column, x) in columns" :key="column">
                <Square
                    :name="getSquareName(column, row)"
                    :piece="squares[getSquareName(column, row)] ?? null"
                    :ghostPiece="getGhostPiece(getSquareName(column, row))"
                    :isDark="isDarkSquare(x, y)"
                    :isLegal="isLegalSquare(getSquareName(column, row))"
                    :isSelected="isSelectedSquare(getSquareName(column, row))"
                    :isHovered="
                        hoveredSquare === getSquareName(column, row) && isLegalSquare(getSquareName(column, row))
                    "
                    :isActive="isActiveSquare(getSquareName(column, row))"
                    :isPremove="isPremoveSquare(getSquareName(column, row))"
                    :isChecked="isCheckedSquare(getSquareName(column, row))"
                    :isWinner="isKingSquare(getSquareName(column, row), true)"
                    :isLoser="isKingSquare(getSquareName(column, row), false)"
                    :isDraggable="isInteractive && !!availableMoves[getSquareName(column, row)]"
                    @select="onSelect"
                    @drag-start="onDragStart"
                    @drag-move="onDragMove"
                    @drag-end="onDragEnd"
                />
            </template>
        </template>
        <BoardArrow v-if="arrow" v-bind="arrow" :rows="rows" :columns="columns" />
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
