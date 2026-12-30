<script setup lang="ts">
import { speedCategories, type PlayerStatistics, type Profile, type SpeedCategory } from "@primechess/types";

definePageMeta({ title: "Profile" });

const route = useRoute();
const [{ data: profile, error }, { data: statistics }] = await Promise.all([
    useApi<Profile>(`/players/${route.params.username}`),
    useApi<PlayerStatistics>(`/players/${route.params.username}/statistics`),
]);

const day = 24 * 60 * 60 * 1000;
const categories = speedCategories.map((type) => ({ type, name: getSpeedName(type) }));

const tab = ref<string>(route.query.tab === "games" ? "games" : "statistics");
const period = ref<StatisticPeriod>(statisticPeriods.at(-1)!);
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

const loadedAt = computed<number>(() => Date.parse(statistics.value?.loadedAt ?? "") || 0);
const periodStart = computed<number>(() => (period.value.days === null ? 0 : loadedAt.value - period.value.days * day));
const periodGames = computed(() => {
    const select = (type: SpeedCategory) =>
        statistics.value?.games[type].filter(({ endedAt }) => Date.parse(endedAt) >= periodStart.value) ?? [];

    return {
        bullet: select("bullet"),
        blitz: select("blitz"),
        rapid: select("rapid"),
        classical: select("classical"),
    };
});
const periodCounts = computed(() => ({
    bullet: periodGames.value.bullet.length,
    blitz: periodGames.value.blitz.length,
    rapid: periodGames.value.rapid.length,
    classical: periodGames.value.classical.length,
}));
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

        <Tabs v-model:value="tab" lazy :showNavigators="false" class="min-w-0">
            <div class="border-surface-800 mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 lg:border-b">
                <TabList class="bg-transparent! max-lg:w-full">
                    <Tab value="statistics">Statistics</Tab>
                    <Tab value="games">Games</Tab>
                </TabList>
                <div v-if="tab === 'statistics'" class="flex flex-wrap items-center gap-3 max-lg:w-full lg:pb-3">
                    <Select
                        v-model="category"
                        :options="categories"
                        optionLabel="name"
                        optionValue="type"
                        aria-label="Speed"
                        class="w-44 max-sm:w-full"
                    >
                        <template #value="{ value }">
                            <span class="flex items-center gap-2.5">
                                <span :class="['size-2 rounded-full bg-current', getSpeedColor(value)]"></span>
                                {{ getSpeedName(value) }}
                            </span>
                        </template>
                        <template #option="{ option }">
                            <span class="flex items-center gap-2.5">
                                <span :class="['size-2 rounded-full bg-current', getSpeedColor(option.type)]"></span>
                                {{ option.name }}
                            </span>
                        </template>
                    </Select>
                    <SelectButton
                        v-model="period"
                        :options="statisticPeriods"
                        optionLabel="label"
                        dataKey="label"
                        :allowEmpty="false"
                        aria-label="Period"
                    />
                </div>
            </div>
            <TabPanels class="bg-transparent! p-0!">
                <TabPanel value="statistics">
                    <div v-if="statistics" class="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2">
                        <RatingStatistics
                            class="xl:col-span-2"
                            :category="category"
                            :rating="profile.ratings[category].value"
                            :games="statistics.games[category]"
                            :period-start="periodStart"
                            :loaded-at="loadedAt"
                            :period="period"
                        />
                        <ResultsCard
                            :title="`${getSpeedName(category)} results`"
                            :games="periodGames[category]"
                            :period="period"
                        />
                        <SpeedsCard :category="category" :counts="periodCounts" :period="period" />
                        <OpeningsCard
                            class="xl:col-span-2"
                            :title="`${getSpeedName(category)} openings`"
                            :games="periodGames[category]"
                            :period="period"
                        />
                    </div>
                    <Message v-else severity="error">
                        The statistics could not be loaded. Try again in a moment.
                    </Message>
                </TabPanel>
                <TabPanel value="games">
                    <Card class="border-surface-800 border">
                        <template #content>
                            <PlayedGames :username="profile.username" />
                        </template>
                    </Card>
                </TabPanel>
            </TabPanels>
        </Tabs>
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
