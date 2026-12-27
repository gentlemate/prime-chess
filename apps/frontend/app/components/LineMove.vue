<script setup lang="ts">
defineProps<{
    isActive: boolean;
}>();
</script>

<template>
    <button
        type="button"
        class="cursor-pointer rounded-md px-1.5 py-0.5 text-sm transition-colors"
        :class="
            isActive
                ? 'bg-primary/15 text-primary-300 font-semibold'
                : 'text-surface-300 hover:bg-surface-800 hover:text-white'
        "
        :aria-pressed="isActive"
    >
        <slot />
    </button>
</template>
