<script setup lang="ts">
import { speedCategories, type Profile, type SpeedCategory } from "@primechess/types";

definePageMeta({ title: "Profile" });

const route = useRoute();
const { data: profile, error } = await useApi<Profile>(`/players/${route.params.username}`);

const categories = speedCategories.map((type) => ({ type, name: getSpeedName(type) }));
const category = ref<SpeedCategory>(
    speedCategories.find((type) => type === route.query.speed) ??
        speedCategories.reduce(
            (best, type) =>
                (profile.value?.ratings[type].gameCount ?? 0) > (profile.value?.ratings[best].gameCount ?? 0)
                    ? type
                    : best,
            "blitz" as SpeedCategory,
        ),
);

const history = computed(() => profile.value?.ratingHistory[category.value] ?? []);
</script>

<template>
    <div v-if="profile" class="mx-auto grid w-full max-w-370 grid-cols-[minmax(0,1fr)] gap-5 p-4 lg:p-6">
        <Card
            class="border-surface-800 border bg-[radial-gradient(38rem_24rem_at_12%_0%,color-mix(in_srgb,var(--p-primary-500)_16%,transparent),transparent_70%)]!"
            :pt="{ content: { class: 'flex flex-wrap items-center gap-x-6 gap-y-5 lg:p-4' } }"
        >
            <template #content>
                <Avatar
                    :label="profile.username.charAt(0).toUpperCase()"
                    size="xlarge"
                    shape="circle"
                    class="bg-primary/15! text-primary-300! font-bold"
                    aria-hidden="true"
                />
                <div class="min-w-0 flex-1">
                    <h1 class="truncate text-3xl font-bold tracking-tighter text-white lg:text-4xl">
                        {{ profile.username }}
                    </h1>
                    <p class="text-surface-400 mt-1 text-sm">
                        Joined <NuxtTime :datetime="profile.createdAt" locale="en-US" month="long" year="numeric" />
                    </p>
                </div>
                <dl class="grid w-full grid-cols-2 gap-6 sm:grid-cols-4 xl:w-auto xl:gap-10">
                    <div v-for="{ type, name } in categories" :key="type">
                        <dt class="text-surface-300 text-sm">{{ name }}</dt>
                        <dd class="text-3xl font-bold tracking-tighter text-white lg:text-4xl">
                            {{ profile.ratings[type].value
                            }}<span
                                v-if="profile.ratings[type].isProvisional"
                                class="text-surface-500"
                                v-tooltip.top="'Provisional: more rated games are needed'"
                                >?</span
                            >
                        </dd>
                    </div>
                </dl>
            </template>
        </Card>

        <div class="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Card
                class="border-surface-800 border"
                :pt="{ body: { class: 'flex-1' }, content: { class: 'grid flex-1' } }"
            >
                <template #title>
                    <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <h2>{{ getSpeedName(category) }} rating</h2>
                        <SelectButton
                            v-model="category"
                            :options="categories"
                            optionLabel="name"
                            optionValue="type"
                            :allowEmpty="false"
                            size="small"
                            aria-label="Rating type"
                        />
                    </div>
                </template>
                <template #content>
                    <RatingChart
                        v-if="history.length > 0"
                        :class="['my-2', getSpeedColor(category)]"
                        :points="history"
                        :label="`${getSpeedName(category)} rating over the last ${history.length} rated games`"
                    />
                    <p v-else class="text-surface-400 grid min-h-64 place-items-center text-sm">
                        No rated {{ category }} games yet.
                    </p>
                </template>
            </Card>

            <div class="grid grid-cols-[minmax(0,1fr)] gap-5 md:max-xl:grid-cols-2">
                <ResultsCard :results="profile.results" />
                <Card class="border-surface-800 border">
                    <template #title><h2 class="mb-2">Last 6 months</h2></template>
                    <template #content><ActivityGrid :activity="profile.activity" :week-count="26" /></template>
                </Card>
            </div>
        </div>

        <Card class="border-surface-800 border">
            <template #title><h2 class="mb-2">Games</h2></template>
            <template #content><PlayedGames :username="profile.username" /></template>
        </Card>
    </div>
    <NotFound
        v-else-if="error?.statusCode === 404"
        title="Player not found"
        description="Check the spelling of the username."
    />
    <NotFound
        v-else
        title="Something went wrong"
        description="The profile could not be loaded. Try again in a moment."
    />
</template>
