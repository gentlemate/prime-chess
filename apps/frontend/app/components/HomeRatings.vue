<script setup lang="ts">
import { speedCategories, type Account, type Profile } from "@primechess/types";
import { gsap } from "gsap";

const props = defineProps<{
    account: Account;
}>();

const recentCount = 30;

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const sectionEl = ref<HTMLElement | null>(null);
let reveal: (() => void) | null = null;

const { data: profile, error } = useApi<Profile>(`/players/${props.account.username}`);

const ratings = computed(() => {
    const { value: player } = profile;
    if (!player) return [];

    return speedCategories.map((category) => ({
        category,
        value: player.ratings[category].value,
        isProvisional: player.ratings[category].isProvisional,
        history: [props.account.startingRating, ...player.ratingHistory[category].map(({ value }) => value)].slice(
            -recentCount - 1,
        ),
    }));
});

useAnimations(sectionEl, () => {
    let animation: gsap.core.Tween | null = null;

    reveal = () => {
        if (!sectionEl.value) return;

        animation = gsap.from(sectionEl.value.children, {
            y: 18,
            opacity: 0,
            duration: 0.45,
            ease: "power3.out",
            stagger: 0.07,
            clearProps: "transform,opacity",
        });
    };
    if (!isHydrating) reveal();

    return () => {
        reveal = null;
        animation?.revert();
    };
});

watch(profile, () => reveal?.(), { flush: "post", once: true });
</script>

<template>
    <Message v-if="error" severity="error">Your ratings could not be loaded. Try again in a moment.</Message>
    <section
        v-else-if="profile"
        ref="sectionEl"
        class="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Your ratings"
    >
        <NuxtLink
            v-for="rating in ratings"
            :key="rating.category"
            :to="{ path: `/profile/${account.username}`, query: { speed: rating.category } }"
            class="focus-visible:outline-primary-400 group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
        >
            <RatingCard v-bind="rating" class="h-full" />
        </NuxtLink>
        <NuxtLink
            :to="`/profile/${account.username}`"
            class="focus-visible:outline-primary-400 group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 sm:col-span-2 xl:col-span-1"
        >
            <WinRateCard :results="profile.results" class="h-full" />
        </NuxtLink>
        <NuxtLink
            :to="`/profile/${account.username}`"
            class="focus-visible:outline-primary-400 group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 sm:col-span-2 xl:col-span-3"
        >
            <Card class="border-surface-800 group-hover:border-primary-500 h-full border transition-colors">
                <template #title><h2 class="mb-2">Last 12 months</h2></template>
                <template #content><ActivityGrid :activity="profile.activity" :week-count="53" /></template>
            </Card>
        </NuxtLink>
    </section>
</template>
