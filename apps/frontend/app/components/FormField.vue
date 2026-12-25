<script setup lang="ts">
defineProps<{
    id: string;
    label: string;
    error?: string;
}>();
</script>

<template>
    <div class="grid gap-1.5">
        <label :for="id" class="text-surface-300 text-sm">{{ label }}</label>
        <slot />
        <Message v-if="error" :id="`${id}-error`" severity="error" size="small" variant="simple">{{ error }}</Message>
    </div>
</template>
