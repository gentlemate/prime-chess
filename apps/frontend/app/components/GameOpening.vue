<script setup lang="ts">
import type { Opening } from "@primechess/chess-lib/openings";

defineProps<{
    opening: Opening;
}>();
</script>

<template>
    <p class="text-surface-300 text-sm">
        <span class="text-surface-400 mr-1.5 tabular-nums">{{ opening.eco }}</span>
        {{ opening.name }}
    </p>
</template>
