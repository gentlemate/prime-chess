<script setup lang="ts">
import AngleLeft from "@primeicons/vue/angle-left";
import AngleRight from "@primeicons/vue/angle-right";
import StepBackward from "@primeicons/vue/step-backward";
import StepForward from "@primeicons/vue/step-forward";
import Sync from "@primeicons/vue/sync";

defineProps<{
    isFirstMove: boolean;
    isLastMove: boolean;
}>();

const emit = defineEmits<{
    (e: "goToFirstMove" | "goToPreviousMove" | "spinChessboard" | "goToNextMove" | "goToLastMove"): void;
}>();
</script>

<template>
    <div class="grid grid-cols-5 gap-2 *:w-full! [&_svg]:size-5!">
        <Button
            variant="outlined"
            severity="secondary"
            size="large"
            iconOnly
            aria-label="First move"
            v-tooltip.top="'First move'"
            :disabled="isFirstMove"
            @click="emit('goToFirstMove')"
        >
            <StepBackward />
        </Button>
        <Button
            variant="outlined"
            severity="secondary"
            size="large"
            iconOnly
            aria-label="Previous move"
            v-tooltip.top="'Previous move'"
            :disabled="isFirstMove"
            @click="emit('goToPreviousMove')"
        >
            <AngleLeft />
        </Button>
        <Button
            variant="outlined"
            severity="secondary"
            size="large"
            iconOnly
            aria-label="Flip board"
            v-tooltip.top="'Flip board'"
            @click="emit('spinChessboard')"
        >
            <Sync />
        </Button>
        <Button
            variant="outlined"
            severity="secondary"
            size="large"
            iconOnly
            aria-label="Next move"
            v-tooltip.top="'Next move'"
            :disabled="isLastMove"
            @click="emit('goToNextMove')"
        >
            <AngleRight />
        </Button>
        <Button
            variant="outlined"
            severity="secondary"
            size="large"
            iconOnly
            aria-label="Last move"
            v-tooltip.top="'Last move'"
            :disabled="isLastMove"
            @click="emit('goToLastMove')"
        >
            <StepForward />
        </Button>
    </div>
</template>
