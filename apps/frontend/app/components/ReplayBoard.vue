<script setup lang="ts">
import { gsap } from "gsap";
import type { UnwrapNestedRefs } from "vue";

defineProps<{
    replay: UnwrapNestedRefs<ReturnType<typeof useReplay>>;
}>();

const sceneEl = ref<HTMLElement | null>(null);

useAnimations(sceneEl, () => {
    const sway = { ease: "sine.inOut", repeat: -1, yoyo: true };
    gsap.to(".hero-board", { rotation: 14, duration: 7, ...sway });
    gsap.to(".hero-board", { rotationX: 32, yPercent: -2, duration: 4.5, ...sway });

    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const tilt = (x: number, y: number): void => {
        gsap.to(".hero-tilt", {
            rotationX: -y * 16,
            rotationY: x * 16,
            duration: 0.8,
            ease: "power3.out",
            overwrite: true,
        });
    };

    const followPointer = (event: PointerEvent): void => {
        tilt(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
    };

    const resetTilt = (): void => {
        tilt(0, 0);
    };

    window.addEventListener("pointermove", followPointer);
    document.documentElement.addEventListener("pointerleave", resetTilt);

    return () => {
        window.removeEventListener("pointermove", followPointer);
        document.documentElement.removeEventListener("pointerleave", resetTilt);
    };
});
</script>

<template>
    <div ref="sceneEl" class="grid place-items-center p-6 perspective-[1100px]" aria-hidden="true">
        <div class="hero-tilt w-[min(21rem,72%)] transform-3d">
            <div
                class="hero-board -translate-y-[2%] rotate-x-38 -rotate-z-14 rounded-xl shadow-[0_14px_0_-2px_var(--p-primary-900)]"
            >
                <Chessboard
                    class="overflow-hidden rounded-xl"
                    :rows="replay.rows"
                    :columns="replay.columns"
                    :squares="replay.squares"
                    :player-in-front-direction="replay.playerInFrontDirection"
                    :active-move="replay.activeMove"
                    :checked-square="replay.checkedSquare"
                    :is-interactive="false"
                />
            </div>
        </div>
    </div>
</template>
