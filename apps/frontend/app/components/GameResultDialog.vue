<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";
import MicrochipAi from "@primeicons/vue/microchip-ai";
import Times from "@primeicons/vue/times";

defineProps<{
    title: string;
    reason: string;
    severity: "success" | "danger" | "info";
    moveCount: number | null;
    ratingChange: number | null;
    canAnalyze: boolean;
}>();

const emit = defineEmits<{
    (e: "analyze"): void;
}>();

const gradients = {
    success: "from-primary-500/30",
    danger: "from-red-500/30",
    info: "from-sky-500/30",
};

const visible = defineModel<boolean>("visible", { required: true });
</script>

<template>
    <Dialog
        v-model:visible="visible"
        modal
        dismissableMask
        :showHeader="false"
        class="w-md max-w-[92vw] overflow-hidden"
        :pt="{ content: { class: 'p-0!' } }"
        :aria-label="title"
    >
        <div
            :class="[
                'relative grid justify-items-center gap-3 bg-radial-[24rem_14rem_at_50%_0] to-transparent px-7 pt-11 pb-7 text-center',
                gradients[severity],
            ]"
        >
            <Confetti v-if="severity === 'success'" />
            <h2 class="text-4xl font-bold tracking-tighter text-white">{{ title }}</h2>
            <p class="text-surface-300">
                {{ reason }}
                <template v-if="moveCount !== null">
                    in {{ moveCount }} {{ moveCount === 1 ? "move" : "moves" }}
                </template>
            </p>
            <Tag v-if="ratingChange !== null" :severity="ratingChange < 0 ? 'danger' : 'success'">
                {{ formatRatingChange(ratingChange) }} rating
            </Tag>
            <div class="mt-5 flex w-full flex-wrap items-start gap-2">
                <div v-if="$slots.actions" class="basis-full"><slot name="actions" /></div>
                <slot name="newGame">
                    <Button class="flex-1 basis-2/5 font-semibold!" @click="navigateTo('/play')">
                        <Bolt />
                        New game
                    </Button>
                </slot>
                <Button
                    v-if="canAnalyze"
                    severity="secondary"
                    variant="outlined"
                    class="flex-1 basis-2/5"
                    @click="emit('analyze')"
                >
                    <MicrochipAi />
                    Analyze
                </Button>
                <Button
                    v-else
                    severity="secondary"
                    variant="outlined"
                    class="flex-1 basis-2/5"
                    @click="visible = false"
                >
                    View board
                </Button>
            </div>
            <Button
                size="small"
                severity="secondary"
                variant="text"
                iconOnly
                class="absolute! top-3 right-3"
                aria-label="Close"
                @click="visible = false"
            >
                <Times />
            </Button>
        </div>
    </Dialog>
</template>
