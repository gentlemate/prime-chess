<script setup lang="ts">
defineProps<{
    title: string;
    description: string;
}>();

const emit = defineEmits<{
    (e: "submit"): void;
}>();

const replay = reactive(useReplay(operaGame, 17));
</script>

<template>
    <div class="grid min-h-full lg:grid-cols-2">
        <section class="grid content-center justify-items-center px-4 py-10 lg:px-10">
            <div class="w-full max-w-md">
                <h1 class="text-3xl font-bold tracking-tighter text-white">{{ title }}</h1>
                <p class="text-surface-400 mt-2">{{ description }}</p>
                <form class="mt-7 grid gap-5" novalidate @submit.prevent="emit('submit')">
                    <slot />
                </form>
                <p class="text-surface-400 mt-6 text-center text-sm">
                    <slot name="footer" />
                </p>
            </div>
        </section>

        <section
            class="border-surface-800 grid items-center overflow-hidden border-l bg-[radial-gradient(38rem_24rem_at_50%_55%,color-mix(in_srgb,var(--p-primary-500)_16%,transparent),transparent_70%)] max-lg:hidden"
        >
            <ReplayBoard :replay="replay" class="[&_.hero-tilt]:w-[min(30rem,72%)]" />
        </section>
    </div>
</template>
