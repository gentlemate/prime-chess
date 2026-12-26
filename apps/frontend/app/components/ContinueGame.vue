<script setup lang="ts">
import type { ChessVariant, TimeControl } from "@primechess/types";
import ArrowRight from "@primeicons/vue/arrow-right";
import Stopwatch from "@primeicons/vue/stopwatch";

defineProps<{
    to: string;
    title: string;
    rating?: number | null;
    text: string;
    variant: ChessVariant;
    timeControl: TimeControl | null;
    isRated?: boolean;
    isYourTurn?: boolean;
    isFinished?: boolean;
}>();
</script>

<template>
    <Card class="border-surface-800 border" :pt="{ content: { class: 'flex flex-wrap items-center gap-4' } }">
        <template #content>
            <span :class="['size-2 shrink-0 rounded-full', isFinished ? 'bg-surface-500' : 'bg-primary-400']"></span>
            <div class="min-w-0 flex-1 basis-56">
                <div class="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <h2 class="text-surface-100 flex max-w-full items-baseline gap-2 text-lg font-semibold">
                        <span class="truncate">{{ title }}</span>
                        <span v-if="rating" class="text-surface-400 font-normal tabular-nums">{{ rating }}</span>
                    </h2>
                    <div class="flex flex-wrap gap-2">
                        <Tag severity="secondary">{{ getVariantName(variant) }}</Tag>
                        <Tag severity="info">
                            <Stopwatch />
                            {{ formatTimeControl(timeControl) }}
                        </Tag>
                        <Tag v-if="isRated" severity="secondary">Rated</Tag>
                    </div>
                </div>
                <p
                    :class="[
                        'text-sm tabular-nums',
                        isYourTurn ? 'text-primary-300 font-semibold' : 'text-surface-400',
                    ]"
                >
                    {{ text }}
                </p>
            </div>
            <div class="flex gap-2">
                <slot v-if="!isFinished" />
                <Button
                    :severity="isYourTurn ? undefined : 'secondary'"
                    :variant="isYourTurn ? undefined : 'outlined'"
                    :class="{ 'font-semibold!': isYourTurn }"
                    @click="navigateTo(to)"
                >
                    {{ isFinished ? "See the game" : "Resume" }}
                    <ArrowRight />
                </Button>
            </div>
        </template>
    </Card>
</template>
