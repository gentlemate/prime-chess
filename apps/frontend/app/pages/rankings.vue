<script setup lang="ts">
import { speedCategories, type RankedPlayer, type SpeedCategory } from "@primechess/types";

definePageMeta({ title: "Rankings" });

const route = useRoute();
const { account } = useAuth();
const categories = speedCategories.map((type) => ({ type, name: getSpeedName(type) }));
const category = ref<SpeedCategory>(speedCategories.find((type) => type === route.query.speed) ?? "blitz");

const { data, status, error } = await useApi<{ players: RankedPlayer[] }>(() => `/rankings/${category.value}`);

const rows = computed(() => (data.value?.players ?? []).map((player, index) => ({ ...player, rank: index + 1 })));
</script>

<template>
    <div class="mx-auto w-full max-w-4xl p-4 lg:p-6">
        <Card class="border-surface-800 border">
            <template #title>
                <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h1 class="text-3xl font-bold tracking-tighter text-white">Rankings</h1>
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
                <Message v-if="error" severity="error"
                    >The rankings could not be loaded. Try again in a moment.</Message
                >
                <DataTable v-else :value="rows" dataKey="username" scrollable :loading="status === 'pending'">
                    <template #empty>No rated {{ category }} games yet. Play against anybody to be the first.</template>
                    <Column field="rank" header="#" class="w-14" />
                    <Column header="Player">
                        <template #body="{ data: player }">
                            <NuxtLink
                                :to="`/profile/${player.username}`"
                                class="hover:text-primary-300 font-medium text-white"
                                >{{ player.username }}</NuxtLink
                            >
                            <Tag v-if="player.username === account?.username" severity="info" class="ml-2">You</Tag>
                        </template>
                    </Column>
                    <Column header="Rating">
                        <template #body="{ data: player }">
                            <span class="font-semibold text-white tabular-nums">{{ player.value }}</span><span
                                v-if="player.isProvisional"
                                class="text-surface-500"
                                v-tooltip.top="'Provisional: more rated games are needed'"
                                >?</span
                            >
                        </template>
                    </Column>
                    <Column field="gameCount" header="Rated games" />
                </DataTable>
            </template>
        </Card>
    </div>
</template>
