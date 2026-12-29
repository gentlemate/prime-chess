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
        ghostPiece?: Piece | null;
        isDark: boolean;
        isLegal?: boolean;
        isSelected?: boolean;
        isHovered?: boolean;
        isActive?: boolean;
        isPremove?: boolean;
        isChecked?: boolean;
        isWinner?: boolean;
        isLoser?: boolean;
        isDraggable?: boolean;
    }>(),
    {
        ghostPiece: null,
        isLegal: false,
        isSelected: false,
        isHovered: false,
        isActive: false,
        isPremove: false,
        isChecked: false,
        isWinner: false,
        isLoser: false,
        isDraggable: true,
    },
);

const emit = defineEmits<{
    (e: "select", name: string): void;
    (e: "dragStart", from: string): void;
    (e: "dragMove", to: string | null): void;
    (e: "dragEnd", from: string, to: string | null): void;
}>();

const minimumDragDistance = 8;
let draggable: Draggable | undefined = undefined;
let isPiecePressed = false;
let isPieceMoving = false;
let isDragCancelled = false;
let pressPoint = { x: 0, y: 0 };
const pieceEl = ref<HTMLElement | null>(null);

const colorClass = computed(() => {
    const colors: SquareColors = getChessboardColor();

    if (!props.isSelected && !props.isHovered) {
        if (props.isPremove) return props.isDark ? "bg-neutral-600" : "bg-neutral-500";
        if (props.isWinner) return "bg-green-500";
        if (props.isLoser) return "bg-red-500";
    }

    if (props.isDark) {
        if (props.isSelected || props.isHovered) return colors.darkSelected;
        if (props.isActive) return colors.darkActive;
        if (props.isChecked) return colors.darkChecked;
        return colors.dark;
    } else {
        if (props.isSelected || props.isHovered) return colors.lightSelected;
        if (props.isActive) return colors.lightActive;
        if (props.isChecked) return colors.lightChecked;
        return colors.light;
    }
});

const onPointerDown = (event: PointerEvent): void => {
    isPiecePressed = false;
    if (event.button !== 0) event.stopPropagation();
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

const preventContextMenu = (event: Event): void => {
    event.preventDefault();
};

const cancelDragOnRightButton = (event: PointerEvent): void => {
    if (!(event.buttons & 2)) return;

    isDragCancelled = true;
    window.addEventListener("contextmenu", preventContextMenu, { capture: true, once: true });
    draggable?.endDrag(event);
};

const stopCancelListener = (): void => {
    window.removeEventListener("pointermove", cancelDragOnRightButton, true);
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
        stopCancelListener();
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
                isDragCancelled = false;
                window.addEventListener("pointermove", cancelDragOnRightButton, true);
                pressPoint = { x: this.pointerX, y: this.pointerY };
            },
            onRelease() {
                stopCancelListener();
            },
            onClick() {
                if (!isDragCancelled) emit("select", props.name);
            },
            onDrag() {
                startMoving(this.pointerX, this.pointerY);
                if (isPieceMoving) emit("dragMove", getSquareAt(this.pointerX, this.pointerY));
            },
            onDragEnd() {
                startMoving(this.pointerX, this.pointerY);
                if (isDragCancelled) emit("dragEnd", props.name, null);
                else if (isPieceMoving) emit("dragEnd", props.name, getSquareAt(this.pointerX, this.pointerY));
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
    stopCancelListener();
    draggable?.kill();
});
</script>

<template>
    <div
        :data-square="name"
        :class="['relative', colorClass]"
        @pointerdown.capture="onPointerDown"
        @click="onSquareClick"
    >
        <img
            v-if="piece"
            ref="pieceEl"
            :class="['relative aspect-square h-full w-full', { 'opacity-0': ghostPiece }]"
            :src="getPieceImage(piece.color, piece.name)"
            :alt="piece.name"
        />
        <img
            v-if="ghostPiece"
            data-ghost
            class="pointer-events-none absolute inset-0 size-full opacity-50"
            :src="getPieceImage(ghostPiece.color, ghostPiece.name)"
            alt=""
        />
        <span v-if="isHovered" data-hovered class="@container pointer-events-none absolute inset-0" aria-hidden="true">
            <span class="block size-full border-[length:7cqw] border-white"></span>
        </span>
        <span
            v-else-if="isLegal"
            :data-legal="piece ? 'capture' : 'move'"
            class="@container pointer-events-none absolute inset-0 grid place-items-center"
            aria-hidden="true"
        >
            <span v-if="piece" class="size-[94%] rounded-full border-[length:8cqw] border-black/35"></span>
            <span v-else class="size-[32%] rounded-full bg-black/35"></span>
        </span>
    </div>
</template>
