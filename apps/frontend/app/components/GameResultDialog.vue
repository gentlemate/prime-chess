<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";

defineProps<{
    title: string;
    reason: string;
    severity: "success" | "danger" | "info";
    moveCount: number | null;
    ratingChange: number | null;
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
            <div class="mt-5 grid w-full grid-cols-2 gap-2">
                <div v-if="$slots.actions" class="col-span-2"><slot name="actions" /></div>
                <Button
                    class="font-semibold!"
                    :severity="$slots.actions ? 'secondary' : undefined"
                    :variant="$slots.actions ? 'outlined' : undefined"
                    @click="navigateTo('/play')"
                >
                    <Bolt />
                    New game
                </Button>
                <Button severity="secondary" variant="outlined" @click="visible = false">View board</Button>
            </div>
        </div>
    </Dialog>
</template>
