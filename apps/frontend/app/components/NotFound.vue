<script setup lang="ts">
defineProps<{
    title: string;
    description: string;
}>();
</script>

<template>
    <div class="grid min-h-full place-content-center justify-items-center gap-2 p-6 text-center">
        <h1 class="text-3xl font-bold tracking-tighter text-white">{{ title }}</h1>
        <p class="text-surface-400">{{ description }}</p>
        <Button severity="secondary" variant="outlined" class="mt-4" @click="navigateTo('/')">Back to home</Button>
    </div>
</template>
