<script setup lang="ts">
import { gsap } from "gsap";

const colors: string[] = ["bg-emerald-400", "bg-sky-400", "bg-orange-400", "bg-red-400", "bg-yellow-300"];
const confettiEl = ref<HTMLElement | null>(null);

useAnimations(confettiEl, () => {
    gsap.fromTo(
        ".confetti",
        { y: -20, opacity: 1 },
        {
            y: 420,
            rotation: () => gsap.utils.random(-620, 620),
            opacity: 0,
            duration: () => gsap.utils.random(1.6, 3),
            delay: () => gsap.utils.random(0, 0.7),
            ease: "power1.in",
        },
    );
});
</script>

<template>
    <div ref="confettiEl" class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span
            v-for="index in 45"
            :key="index"
            :class="['confetti absolute top-0 h-3 w-1.5 rounded-sm opacity-0', colors[index % colors.length]]"
            :style="{ left: `${(index * 37) % 100}%` }"
        ></span>
    </div>
</template>
