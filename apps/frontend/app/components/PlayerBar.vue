<script setup lang="ts">
import { gsap } from "gsap";
import type { Piece } from "@primechess/chess-lib";

const props = defineProps<{
    color: string;
    name: string;
    rating: number | null;
    time: number | null;
    severity: string;
    isActive: boolean;
    isYou: boolean;
    capturedPieces: Piece[];
    advantage: number;
}>();

const pieceNames: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };

const capturedLabel = computed<string | undefined>(() => {
    if (props.capturedPieces.length === 0) return undefined;

    const counts: string[] = Object.entries(pieceNames)
        .map(([name, label]) => ({ label, count: props.capturedPieces.filter((piece) => piece.name === name).length }))
        .filter(({ count }) => count > 0)
        .map(({ label, count }) => `${count} ${label}${count > 1 ? "s" : ""}`);

    return `Captured: ${counts.join(", ")}`;
});

const capturedImages = computed(() =>
    props.capturedPieces.map((piece, index, pieces) => ({
        key: piece.name + pieces.slice(0, index).filter(({ name }) => name === piece.name).length,
        src: getPieceImage(piece.color, piece.name),
        isSameAsPrevious: pieces[index - 1]?.name === piece.name,
    })),
);

const showCapturedPiece = (element: Element, done: () => void): void => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        done();
        return;
    }

    gsap.from(element, {
        scale: 0.5,
        opacity: 0,
        duration: 0.35,
        ease: "back.out(2)",
        clearProps: "all",
        onComplete: done,
    });
};
</script>

<template>
    <div class="@container flex min-h-12 items-center gap-3 px-1">
        <span class="bg-surface-600 grid size-10 shrink-0 place-items-center rounded-full p-1">
            <img :src="getPieceImage(color, 'k')" alt="" />
        </span>
        <div class="flex min-w-0 flex-col">
            <div class="flex min-w-0 items-center gap-2">
                <span class="truncate font-semibold text-white">{{ name }}</span>
                <span v-if="rating !== null" class="text-surface-400 tabular-nums">{{ rating }}</span>
                <Tag v-if="isYou" severity="info">You</Tag>
            </div>
            <div class="flex h-5.5 items-center gap-2">
                <div
                    class="flex shrink-0"
                    :role="capturedPieces.length > 0 ? 'img' : undefined"
                    :aria-label="capturedLabel"
                >
                    <TransitionGroup :css="false" @enter="showCapturedPiece">
                        <img
                            v-for="image in capturedImages"
                            :key="image.key"
                            :src="image.src"
                            alt=""
                            class="size-5 max-w-none [filter:var(--outline)_var(--outline)_var(--outline)] [--outline:drop-shadow(0_0_0.5px_var(--p-surface-300))] @max-[23.5rem]:size-4"
                            :class="{ '-ml-2 @max-md:-ml-2.75 @max-[23.5rem]:-ml-2.5': image.isSameAsPrevious }"
                        />
                    </TransitionGroup>
                </div>
                <span v-if="advantage > 0" class="text-primary-300 text-sm font-bold tabular-nums"
                    >+{{ advantage }}</span
                >
            </div>
        </div>
        <Tag
            v-if="time !== null"
            :severity="severity"
            role="timer"
            :class="[
                'ml-auto min-w-25 rounded-[10px]! px-3.5! pt-2! pb-2.25! text-3xl! leading-none! tracking-tight',
                { 'opacity-50': !isActive },
            ]"
        >
            {{ formatDuration(time) }}
        </Tag>
    </div>
</template>
