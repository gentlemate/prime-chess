<script setup lang="ts">
const props = defineProps<{
    activity: { date: string; count: number }[];
    weekCount: number;
}>();

const dayDuration = 24 * 60 * 60 * 1000;
const levels: string[] = ["bg-surface-800", "bg-primary-900", "bg-primary-700", "bg-primary-500", "bg-primary-300"];

const scrollEl = ref<HTMLElement | null>(null);
const today = useState<number>("activity-today", () => Date.now());

const days = computed(() => {
    const counts = new Map<string, number>(props.activity.map(({ date, count }) => [date, count]));
    const lastDay = new Date(today.value);
    const weekday: number = (lastDay.getUTCDay() + 6) % 7;
    const dayCount: number = (props.weekCount - 1) * 7 + weekday + 1;

    return Array.from({ length: dayCount }, (_, index) => {
        const date = new Date(today.value - (dayCount - 1 - index) * dayDuration);
        const key: string = date.toISOString().slice(0, 10);
        const count: number = counts.get(key) ?? 0;
        const name: string = date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
        });

        return {
            key,
            count,
            label: `${name}: ${count === 0 ? "no games" : count === 1 ? "1 game" : `${count} games`}`,
            level: levels[count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4],
        };
    });
});

const total = computed<number>(() => days.value.reduce((sum, { count }) => sum + count, 0));

onMounted(() => {
    scrollEl.value?.scrollTo({ left: scrollEl.value.scrollWidth });
});
</script>

<template>
    <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div ref="scrollEl" class="overflow-x-auto">
            <div
                :style="{ minWidth: `${weekCount * 0.6875}rem` }"
                class="grid auto-cols-fr grid-flow-col grid-rows-7 gap-0.75"
                role="img"
                :aria-label="`${total} games over the last ${weekCount} weeks`"
            >
                <span
                    v-for="day in days"
                    :key="day.key"
                    v-tooltip.top="day.label"
                    :class="['aspect-square rounded-xs', day.level]"
                ></span>
            </div>
        </div>
        <div class="text-surface-400 flex items-center gap-1 text-xs" aria-hidden="true">
            <span class="mr-1">Less</span>
            <span v-for="level in levels" :key="level" :class="['size-2.5 rounded-xs', level]"></span>
            <span class="ml-1">More</span>
        </div>
    </div>
</template>
