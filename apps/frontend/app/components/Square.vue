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
    (e: "dragStart", from: string): void;
    (e: "dragEnd", from: string, to: string | null): void;
}>();

let draggable: Draggable | undefined = undefined;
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
            bounds: element.closest<HTMLElement>("[data-chessboard]"),
            onDragStart() {
                emit("dragStart", props.name);
            },
            onDragEnd() {
                const elements = document.elementsFromPoint(this.pointerX, this.pointerY);
                const square = elements.find((el) => el.hasAttribute("data-square")) as HTMLElement | undefined;
                const to: string | null = square?.dataset?.square ?? null;

                emit("dragEnd", props.name, to);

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
    <div :data-square="name" :class="colorClass">
        <img
            v-if="piece"
            ref="pieceEl"
            class="relative aspect-square h-full w-full"
            :src="getPieceImage(piece.color, piece.name)"
            :alt="piece.name"
        />
    </div>
</template>
