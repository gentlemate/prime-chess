<script setup lang="ts">
import type { Piece } from "@primechess/chess-lib";
import type { SquareColors } from "~/types/SquareColor";
import { gsap } from "gsap";
import Draggable from "gsap/Draggable";
gsap.registerPlugin(Draggable);
const { getChessboardColor } = useSettings();

const props = withDefaults(
    defineProps<{
        name: string;
        piece: Piece | null;
        isDark: boolean;
        isLegal?: boolean;
        isActive?: boolean;
        isPremove?: boolean;
        isChecked?: boolean;
        isDraggable?: boolean;
    }>(),
    {
        isLegal: false,
        isActive: false,
        isPremove: false,
        isChecked: false,
        isDraggable: true,
    },
);

const emit = defineEmits<{
    (e: "select", name: string): void;
    (e: "dragStart", from: string): void;
    (e: "dragEnd", from: string, to: string | null): void;
}>();

const minimumDragDistance = 8;
let draggable: Draggable | undefined = undefined;
let isPiecePressed = false;
let isPieceMoving = false;
let pressPoint = { x: 0, y: 0 };
const pieceEl = ref<HTMLElement | null>(null);

const colorClass = computed(() => {
    const colors: SquareColors = getChessboardColor();

    if (props.isDark) {
        if (props.isLegal) return colors.darkLegal;
        if (props.isPremove) return colors.darkPremove;
        if (props.isActive) return colors.darkActive;
        if (props.isChecked) return colors.darkChecked;
        return colors.dark;
    } else {
        if (props.isLegal) return colors.lightLegal;
        if (props.isPremove) return colors.lightPremove;
        if (props.isActive) return colors.lightActive;
        if (props.isChecked) return colors.lightChecked;
        return colors.light;
    }
});

const onPointerDown = (): void => {
    isPiecePressed = false;
};

const onSquareClick = (): void => {
    if (!isPiecePressed) emit("select", props.name);
};

const getSquareAt = (x: number, y: number): string | null => {
    const square = document.elementsFromPoint(x, y).find((element) => element.hasAttribute("data-square"));

    return square?.getAttribute("data-square") ?? null;
};

const startMoving = (x: number, y: number): void => {
    if (isPieceMoving || Math.hypot(x - pressPoint.x, y - pressPoint.y) < minimumDragDistance) return;

    isPieceMoving = true;
    emit("dragStart", props.name);
};

const stopDragging = (): void => {
    if (!draggable?.isDragging) return;

    gsap.to(draggable.target, { x: 0, y: 0, duration: 0.2 });
    emit("dragEnd", props.name, null);
};

watch(
    [pieceEl, () => props.isDraggable],
    ([element, isDraggable]) => {
        stopDragging();
        draggable?.kill();
        draggable = undefined;

        if (!element || !isDraggable) return;

        draggable = Draggable.create(element, {
            type: "x,y",
            minimumMovement: 0.01,
            bounds: element.closest<HTMLElement>("[data-chessboard]"),
            onPress() {
                isPiecePressed = true;
                isPieceMoving = false;
                pressPoint = { x: this.pointerX, y: this.pointerY };
            },
            onClick() {
                emit("select", props.name);
            },
            onDrag() {
                startMoving(this.pointerX, this.pointerY);
            },
            onDragEnd() {
                startMoving(this.pointerX, this.pointerY);
                if (isPieceMoving) emit("dragEnd", props.name, getSquareAt(this.pointerX, this.pointerY));
                else emit("select", props.name);

                gsap.to(element, {
                    x: 0,
                    y: 0,
                    duration: 0.2,
                });
            },
        })[0];
    },
    { flush: "post" },
);

onBeforeUnmount(() => {
    draggable?.kill();
});
</script>

<template>
    <div :data-square="name" :class="colorClass" @pointerdown.capture="onPointerDown" @click="onSquareClick">
        <img
            v-if="piece"
            ref="pieceEl"
            class="relative aspect-square h-full w-full"
            :src="getPieceImage(piece.color, piece.name)"
            :alt="piece.name"
        />
    </div>
</template>
