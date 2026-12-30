<script setup lang="ts">
import { ChessVariant, type TimeControl } from "@primechess/types";
import type { OpponentType } from "~/utils/opponents";

const { createComputerGame } = useCreateGame();
const hasQuickStart = useQuickStart();

const timeControls: TimeControl[] = [
    { initial: 60, increment: 0 },
    { initial: 180, increment: 0 },
    { initial: 300, increment: 0 },
    { initial: 600, increment: 0 },
];
const speeds = timeControls.map((timeControl) => ({ name: formatTimeControl(timeControl), timeControl }));
const levels = computerLevels.map((_, index) => ({ name: `Level ${index + 1}`, value: index + 1 }));

const speed = ref<string>("5+0");
const level = ref<number>(3);
const timeControl = computed<TimeControl>(() => speeds.find(({ name }) => name === speed.value)!.timeControl);

const openNewGame = async (opponent: OpponentType): Promise<void> => {
    hasQuickStart.value = true;
    await navigateTo({ path: "/play", query: { opponent, speed: speed.value } });
};

const startGame = async (opponent: OpponentType): Promise<void> => {
    if (opponent === "computer") {
        await createComputerGame(ChessVariant.Standard, timeControl.value, "random", level.value);
    } else {
        await openNewGame(opponent);
    }
};

const modes = opponents.filter(({ type }) => type !== "local");
</script>

<template>
    <section class="@container" aria-labelledby="quick-play">
        <Tabs v-model:value="speed" :showNavigators="false">
            <div class="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-1.5">
                <h2 id="quick-play" class="text-xl font-semibold text-white">Quick play</h2>
                <TabList class="bg-transparent! max-sm:w-full">
                    <Tab v-for="{ name } in speeds" :key="name" :value="name" class="py-2! max-sm:flex-1 max-sm:px-0!">
                        {{ name }}
                    </Tab>
                </TabList>
            </div>
            <TabPanels class="bg-transparent! p-0!">
                <TabPanel :value="speed" class="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-5 @min-[52rem]:grid-cols-3">
                    <Card
                        v-for="mode in modes"
                        :key="mode.type"
                        class="border-surface-800 border"
                        :pt="{ body: { class: 'flex-1' }, content: { class: 'flex flex-1 flex-col gap-4.5' } }"
                    >
                        <template #content>
                            <div class="flex items-center gap-3.5">
                                <span
                                    class="bg-primary/15 text-primary-300 grid size-10 shrink-0 place-items-center rounded-lg"
                                >
                                    <component :is="mode.icon" class="size-5!" />
                                </span>
                                <div class="min-w-0">
                                    <h3 class="text-lg/6 font-semibold text-white">{{ mode.name }}</h3>
                                    <p class="text-surface-400 text-sm">{{ mode.note }}</p>
                                </div>
                            </div>
                            <div class="mt-auto grid auto-cols-fr grid-flow-col gap-2">
                                <Select
                                    v-if="mode.type === 'computer'"
                                    v-model="level"
                                    :options="levels"
                                    optionLabel="name"
                                    optionValue="value"
                                    aria-label="Level"
                                    class="min-w-0"
                                    :pt="{ label: { class: 'pr-0!' }, dropdown: { class: 'w-7!' } }"
                                />
                                <Button
                                    :severity="mode.type === 'anybody' ? undefined : 'secondary'"
                                    :variant="mode.type === 'anybody' ? undefined : 'outlined'"
                                    :aria-label="`${mode.action}: ${mode.name}`"
                                    class="min-w-0 px-2! font-semibold! whitespace-nowrap"
                                    @click="startGame(mode.type)"
                                >
                                    {{ mode.action }}
                                </Button>
                            </div>
                        </template>
                    </Card>
                </TabPanel>
            </TabPanels>
        </Tabs>
    </section>
</template>
