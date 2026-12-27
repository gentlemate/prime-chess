<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";

defineProps<{
    label: string;
    isSecondary: boolean;
    isSearching: boolean;
    hasError: boolean;
}>();

const emit = defineEmits<{
    (e: "search" | "cancel"): void;
}>();
</script>

<template>
    <div class="grid gap-2" aria-live="polite">
        <Message v-if="hasError" severity="error">The search could not start. Try again in a moment.</Message>
        <div v-if="isSearching" class="grid grid-cols-2 gap-2">
            <Button disabled class="font-semibold!">
                <span class="size-2 shrink-0 rounded-full bg-current motion-safe:animate-pulse"></span>
                Searching
            </Button>
            <Button severity="secondary" variant="outlined" @click="emit('cancel')">Cancel</Button>
        </div>
        <Button
            v-else
            fluid
            class="font-semibold!"
            :severity="isSecondary ? 'secondary' : undefined"
            :variant="isSecondary ? 'outlined' : undefined"
            @click="emit('search')"
        >
            <Bolt />
            {{ label }}
        </Button>
    </div>
</template>
