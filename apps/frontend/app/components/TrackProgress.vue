<script setup lang="ts">
import Check from "@primeicons/vue/check";

const benefits: string[] = [
    "A rating for each speed",
    "All your games, ready to analyze",
    "Detailed stats on your play",
];
const exampleHistory: number[] = [1100, 1150, 1125, 1175, 1200];
</script>

<template>
    <Card
        class="border-surface-800 border"
        :pt="{
            body: { class: '@container flex-1' },
            content: {
                class: 'grid flex-1 grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-5 @min-[36rem]:grid-cols-[auto_minmax(0,1fr)] @min-[36rem]:grid-rows-[auto_1fr]',
            },
        }"
    >
        <template #content>
            <div>
                <h2 class="text-xl font-semibold text-white">Track your progress</h2>
                <ul class="mt-5 grid gap-3">
                    <li v-for="benefit in benefits" :key="benefit" class="text-surface-200 flex items-center gap-2.5">
                        <Check class="text-primary-400 shrink-0" />
                        {{ benefit }}
                    </li>
                </ul>
            </div>
            <RatingCard
                class="@min-[36rem]:col-start-2 @min-[36rem]:row-span-2 @min-[36rem]:row-start-1"
                category="blitz"
                :value="exampleHistory.at(-1)!"
                :isProvisional="false"
                :history="exampleHistory"
                aria-hidden="true"
            />
            <div class="flex flex-wrap gap-3 self-end">
                <Button class="font-semibold!" @click="navigateTo('/register')">Create an account</Button>
                <Button severity="secondary" variant="text" class="font-semibold!" @click="navigateTo('/login')">
                    Log in
                </Button>
            </div>
        </template>
    </Card>
</template>
