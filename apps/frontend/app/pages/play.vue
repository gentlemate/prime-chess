<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";
import Check from "@primeicons/vue/check";
import Copy from "@primeicons/vue/copy";
import Desktop from "@primeicons/vue/desktop";
import FaceSmile from "@primeicons/vue/face-smile";
import MicrochipAi from "@primeicons/vue/microchip-ai";
import Stopwatch from "@primeicons/vue/stopwatch";
import Users from "@primeicons/vue/users";
import { ChessVariant, getSpeedCategory, type SideChoice, type TimeControl } from "@primechess/types";
import { gsap } from "gsap";

definePageMeta({ title: "New game" });

type OpponentType = "local" | "friend" | "anybody" | "computer";

const route = useRoute();
const requestUrl = useRequestURL();
const { account } = useAuth();
const { isLoading, hasError, invitedGameId, createLocalGame, createComputerGame, createOnlineGame, stopWaiting } =
    useCreateGame();
const { isSearching, hasSearchError, search, stopSearching } = useMatchmaking();

const opponents = [
    {
        type: "anybody" as OpponentType,
        name: "Anybody",
        note: "Find an opponent",
        icon: markRaw(Users),
        isAvailable: true,
        heading: "Play anybody",
        description: "We pair you with a player who picked the same settings. Sides are random.",
        action: "Find an opponent",
    },
    {
        type: "friend" as OpponentType,
        name: "Friend",
        note: "Share a link",
        icon: markRaw(FaceSmile),
        isAvailable: true,
        heading: "Invite a friend",
        description: "Create the game, then send your friend the link. The game starts as soon as they join.",
        action: "Create game",
    },
    {
        type: "local" as OpponentType,
        name: "Local",
        note: "Same screen",
        icon: markRaw(Desktop),
        isAvailable: true,
        heading: "Play on this screen",
        description: "White and Black take turns on the same board.",
        action: "Start game",
    },
    {
        type: "computer" as OpponentType,
        name: "Computer",
        note: "Choose a level",
        icon: markRaw(MicrochipAi),
        isAvailable: true,
        heading: "Play the computer",
        description: "Stockfish runs in your browser. Level 1 makes many mistakes, level 10 plays at full strength.",
        action: "Start game",
    },
];

const variants = [
    { name: "Standard", type: ChessVariant.Standard },
    { name: "Fischer random", type: ChessVariant.FischerRandom },
];

const sides: { name: string; type: SideChoice }[] = [
    { name: "White", type: "white" },
    { name: "Random", type: "random" },
    { name: "Black", type: "black" },
];

const levels: number[] = computerLevels.map((_, index) => index + 1);

const modes: { name: string; isRated: boolean }[] = [
    { name: "Rated", isRated: true },
    { name: "Casual", isRated: false },
];

const ratingRanges: { name: string; range: number }[] = [
    { name: "Any", range: 0 },
    { name: "±100", range: 100 },
    { name: "±200", range: 200 },
    { name: "±400", range: 400 },
];

const speeds: TimeControl[] = [
    { initial: 60, increment: 0 },
    { initial: 120, increment: 1 },
    { initial: 180, increment: 0 },
    { initial: 180, increment: 2 },
    { initial: 300, increment: 0 },
    { initial: 300, increment: 3 },
    { initial: 600, increment: 0 },
    { initial: 600, increment: 5 },
    { initial: 900, increment: 10 },
    { initial: 1800, increment: 0 },
    { initial: 2700, increment: 30 },
    { initial: 3600, increment: 30 },
];

const rings: string[] = ["inset-0", "inset-[12.5%]", "inset-1/4", "inset-[37.5%]"];

const ringsEl = ref<HTMLElement | null>(null);
const inviteEl = ref<HTMLElement | null>(null);
const requestedOpponentType = computed<OpponentType>(
    () => opponents.find(({ type }) => type === route.query.opponent)?.type ?? "anybody",
);
const opponentType = ref<OpponentType>(requestedOpponentType.value);
const opponent = computed(() => opponents.find((option) => option.type === opponentType.value)!);
const variant = ref(variants[0]!);
const side = ref<SideChoice>("random");
const level = ref<number>(3);
const wantsRated = ref<boolean>(true);
const ratingRange = ref<number>(0);
const speedType = ref<string>("unlimited");
const customMinutes = ref<number | null>(null);
const customIncrement = ref<number | null>(0);

const allSpeedOptions = [
    ...speeds.map((speed) => {
        const name: string = formatTimeControl(speed);
        return { type: name, name, note: getSpeedName(getSpeedCategory(speed)), class: "col-span-2" };
    }),
    { type: "unlimited", name: "Unlimited", note: "No clock", class: "col-span-3" },
    { type: "custom", name: "Custom", note: null, class: "col-span-3" },
];
const speedOptions = computed(() =>
    opponentType.value === "anybody"
        ? allSpeedOptions
              .filter(({ type }) => type !== "unlimited")
              .map((option) => (option.type === "custom" ? { ...option, class: "col-span-6" } : option))
        : allSpeedOptions,
);
const timeControl = computed<TimeControl | null>(() => {
    if (speedType.value === "custom") {
        return customMinutes.value
            ? { initial: customMinutes.value * 60, increment: customIncrement.value ?? 0 }
            : null;
    }

    return speeds.find((speed) => formatTimeControl(speed) === speedType.value) ?? null;
});
const isTimeMissing = computed<boolean>(() => speedType.value === "custom" && timeControl.value === null);
const customNote = computed<string | null>(() =>
    speedType.value === "custom" && timeControl.value ? getSpeedName(getSpeedCategory(timeControl.value)) : null,
);

const canBeRated = computed<boolean>(
    () => opponentType.value === "anybody" && account.value !== null && variant.value.type === ChessVariant.Standard,
);
const isRated = computed<boolean>(() => canBeRated.value && wantsRated.value);
const isWaiting = computed<boolean>(() => invitedGameId.value !== null || isSearching.value);
const inviteLink = computed<string>(() => `${requestUrl.origin}/games/${invitedGameId.value}`);
const isCopied = ref<boolean>(false);
let copiedTimeout: ReturnType<typeof setTimeout> | undefined;

const toNumber = (value: unknown): number | null => (typeof value === "number" ? value : null);

const createGame = async (): Promise<void> => {
    if (opponent.value.type === "friend") {
        await createOnlineGame(variant.value.type, timeControl.value, side.value);
    } else if (opponent.value.type === "anybody" && timeControl.value) {
        await search({
            variant: variant.value.type,
            timeControl: timeControl.value,
            isRated: isRated.value,
            ratingRange: isRated.value && ratingRange.value > 0 ? ratingRange.value : null,
        });
    } else if (opponent.value.type === "computer") {
        await createComputerGame(variant.value.type, timeControl.value, side.value, level.value);
    } else {
        await createLocalGame(variant.value.type, timeControl.value);
    }
};

const copyLink = async (): Promise<void> => {
    try {
        await navigator.clipboard.writeText(inviteLink.value);
        isCopied.value = true;
        clearTimeout(copiedTimeout);
        copiedTimeout = setTimeout(() => {
            isCopied.value = false;
        }, 2000);
    } catch {
        inviteEl.value?.querySelector("input")?.select();
    }
};

watch(
    invitedGameId,
    (gameId) => {
        isCopied.value = false;
        if (gameId) inviteEl.value?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    },
    { flush: "post" },
);

watch(
    isSearching,
    (isStarted) => {
        if (isStarted) inviteEl.value?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    },
    { flush: "post" },
);

watch(requestedOpponentType, (type) => {
    if (!isWaiting.value) opponentType.value = type;
});

watch(
    speedOptions,
    (options) => {
        if (!options.some(({ type }) => type === speedType.value)) speedType.value = "5+0";
    },
    { immediate: true },
);

onBeforeUnmount(() => {
    clearTimeout(copiedTimeout);
});

useAnimations(ringsEl, () => {
    gsap.to(".sweep", { rotation: 360, duration: 9, ease: "none", repeat: -1 });
});
</script>

<template>
    <div
        class="mx-auto grid min-h-full w-full max-w-370 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_auto] gap-5 p-4 lg:p-6 xl:grid-cols-[26rem_minmax(0,1fr)] xl:grid-rows-[1fr_auto]"
    >
        <Card
            class="border-surface-800 border xl:row-span-2"
            :pt="{ body: { class: 'flex-1' }, content: { class: 'flex flex-1 flex-col gap-6' } }"
        >
            <template #title>
                <h1 class="mb-3 text-3xl font-bold tracking-tighter text-white">Create a game</h1>
            </template>
            <template #content>
                <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Opponent">
                    <label
                        v-for="option in opponents"
                        :key="option.type"
                        :for="`opponent-${option.type}`"
                        class="border-surface-700 bg-surface-900 text-surface-200 hover:not-has-disabled:border-primary-400 has-focus-visible:outline-primary-400 has-checked:border-primary-400 has-checked:bg-primary-500/15 has-checked:text-primary-300 flex cursor-pointer items-start justify-between gap-2 rounded-lg border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-45"
                    >
                        <span class="grid justify-items-start">
                            <component :is="option.icon" class="mb-1.5" />
                            <span class="font-semibold">{{ option.name }}</span>
                            <span class="text-xs opacity-75">{{ option.note }}</span>
                        </span>
                        <RadioButton
                            v-model="opponentType"
                            :inputId="`opponent-${option.type}`"
                            name="opponent"
                            :value="option.type"
                            :disabled="!option.isAvailable || isWaiting"
                        />
                    </label>
                </div>

                <div class="flex flex-col gap-2">
                    <span class="text-surface-400 text-sm">Variant</span>
                    <SelectButton
                        v-model="variant"
                        :options="variants"
                        optionLabel="name"
                        :allowEmpty="false"
                        :disabled="isWaiting"
                        fluid
                        aria-label="Variant"
                    />
                </div>

                <div v-if="opponent.type === 'computer'" class="flex flex-col gap-2">
                    <span class="text-surface-400 text-sm">Level</span>
                    <SelectButton
                        v-model="level"
                        :options="levels"
                        :allowEmpty="false"
                        fluid
                        aria-label="Level"
                        :pt="{ pcToggleButton: { root: { class: 'min-w-0' }, content: { class: 'px-0!' } } }"
                    />
                </div>

                <div v-if="opponent.type === 'friend' || opponent.type === 'computer'" class="flex flex-col gap-2">
                    <span class="text-surface-400 text-sm">Your side</span>
                    <SelectButton
                        v-model="side"
                        :options="sides"
                        optionLabel="name"
                        optionValue="type"
                        :allowEmpty="false"
                        :disabled="isWaiting"
                        fluid
                        aria-label="Your side"
                    />
                </div>

                <div v-if="canBeRated" class="flex flex-col gap-2">
                    <span class="text-surface-400 text-sm">Mode</span>
                    <SelectButton
                        v-model="wantsRated"
                        :options="modes"
                        optionLabel="name"
                        optionValue="isRated"
                        :allowEmpty="false"
                        :disabled="isWaiting"
                        fluid
                        aria-label="Mode"
                    />
                </div>

                <div v-if="isRated" class="flex flex-col gap-2">
                    <span class="text-surface-400 text-sm">Opponent rating</span>
                    <SelectButton
                        v-model="ratingRange"
                        :options="ratingRanges"
                        optionLabel="name"
                        optionValue="range"
                        :allowEmpty="false"
                        :disabled="isWaiting"
                        fluid
                        aria-label="Opponent rating"
                    />
                </div>

                <div class="flex flex-col gap-2">
                    <span class="text-surface-400 text-sm">Speed</span>
                    <div class="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Speed">
                        <label
                            v-for="speed in speedOptions"
                            :key="speed.type"
                            :for="`speed-${speed.type}`"
                            :class="speed.class"
                            class="border-surface-700 bg-surface-900 text-surface-200 hover:not-has-disabled:border-primary-400 has-focus-visible:outline-primary-400 has-checked:border-primary-400 has-checked:bg-primary-500/15 has-checked:text-primary-300 relative grid min-h-14.5 cursor-pointer content-center justify-items-center rounded-lg border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-45"
                        >
                            <span class="font-semibold">{{ speed.name }}</span>
                            <span v-if="speed.type === 'custom' ? customNote : speed.note" class="text-xs opacity-75">{{
                                speed.type === "custom" ? customNote : speed.note
                            }}</span>
                            <RadioButton
                                v-model="speedType"
                                :inputId="`speed-${speed.type}`"
                                name="speed"
                                :value="speed.type"
                                :disabled="isWaiting"
                                class="sr-only!"
                            />
                        </label>
                    </div>
                    <div v-if="speedType === 'custom'" class="mt-1 grid grid-cols-2 items-end gap-2">
                        <label class="text-surface-400 grid gap-1.5 text-xs" for="custom-minutes">
                            Minutes per player
                            <InputNumber
                                v-model="customMinutes"
                                @input="customMinutes = toNumber($event.value)"
                                inputId="custom-minutes"
                                :min="1"
                                :max="180"
                                :disabled="isWaiting"
                                showButtons
                                fluid
                            />
                        </label>
                        <label class="text-surface-400 grid gap-1.5 text-xs" for="custom-increment">
                            Increment in seconds
                            <InputNumber
                                v-model="customIncrement"
                                @input="customIncrement = toNumber($event.value)"
                                inputId="custom-increment"
                                :min="0"
                                :max="60"
                                :disabled="isWaiting"
                                showButtons
                                fluid
                            />
                        </label>
                    </div>
                </div>

                <Message v-if="hasError" severity="error"
                    >The game could not be created. Try again in a moment.</Message
                >

                <Message v-if="hasSearchError" severity="error"
                    >The search could not start. Try again in a moment.</Message
                >

                <Button
                    size="large"
                    fluid
                    class="mt-auto font-semibold!"
                    :loading="isLoading"
                    :disabled="isWaiting || isTimeMissing"
                    @click="createGame"
                >
                    <Bolt v-if="!isLoading" />
                    {{ opponent.action }}
                </Button>
            </template>
        </Card>

        <Card
            class="border-surface-800 overflow-hidden border"
            :pt="{
                body: { class: 'flex-1' },
                content: { class: 'relative grid min-h-96 flex-1 place-items-center' },
            }"
        >
            <template #content>
                <div ref="ringsEl" class="absolute aspect-square w-[min(38rem,120%)]" aria-hidden="true">
                    <div
                        v-for="ring in rings"
                        :key="ring"
                        :class="['border-primary-400/20 absolute rounded-full border', ring]"
                    ></div>
                    <div
                        class="sweep to-primary-500/20 absolute inset-0 rounded-full bg-conic from-transparent from-72%"
                    ></div>
                </div>
                <div
                    ref="inviteEl"
                    class="from-surface-950 relative grid w-full max-w-md justify-items-center gap-4 rounded-2xl bg-radial-[closest-side] from-60% to-transparent p-8 text-center"
                    aria-live="polite"
                >
                    <span class="bg-primary/15 text-primary grid size-16 place-items-center rounded-full">
                        <component :is="opponent.icon" class="size-7!" />
                    </span>
                    <template v-if="isSearching">
                        <h2 class="text-xl font-semibold text-white">Looking for an opponent</h2>
                        <div class="flex flex-wrap justify-center gap-2">
                            <Tag severity="secondary">{{ variant.name }}</Tag>
                            <Tag severity="info">
                                <Stopwatch />
                                {{ isTimeMissing ? "Custom" : formatTimeControl(timeControl) }}
                            </Tag>
                            <Tag severity="secondary">{{ isRated ? "Rated" : "Casual" }}</Tag>
                        </div>
                        <p class="text-surface-300 flex items-center gap-2.5">
                            <span class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"></span>
                            The game starts as soon as we find one
                        </p>
                        <Button severity="secondary" variant="outlined" @click="stopSearching">Cancel</Button>
                    </template>
                    <template v-else-if="isWaiting">
                        <h2 class="text-xl font-semibold text-white">Send this link to your friend</h2>
                        <InputGroup>
                            <InputText :modelValue="inviteLink" readonly aria-label="Invite link" />
                            <Button class="shrink-0 font-semibold!" @click="copyLink">
                                <Check v-if="isCopied" />
                                <Copy v-else />
                                {{ isCopied ? "Copied" : "Copy" }}
                            </Button>
                        </InputGroup>
                        <p class="text-surface-300 flex items-center gap-2.5">
                            <span class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"></span>
                            Waiting for your friend
                        </p>
                        <Button severity="secondary" variant="outlined" @click="stopWaiting">Cancel</Button>
                    </template>
                    <template v-else>
                        <h2 class="text-xl font-semibold text-white">{{ opponent.heading }}</h2>
                        <p class="text-surface-300 text-balance">{{ opponent.description }}</p>
                        <div class="flex flex-wrap justify-center gap-2">
                            <Tag severity="secondary">{{ variant.name }}</Tag>
                            <Tag severity="info">
                                <Stopwatch />
                                {{ isTimeMissing ? "Custom" : formatTimeControl(timeControl) }}
                            </Tag>
                            <Tag v-if="opponentType === 'computer'" severity="secondary">Level {{ level }}</Tag>
                            <Tag v-if="opponentType === 'anybody'" severity="secondary">
                                {{ isRated ? "Rated" : "Casual" }}
                            </Tag>
                        </div>
                        <p v-if="opponentType === 'anybody'" class="text-surface-400 text-sm text-balance">
                            <template v-if="isRated">This game will change your rating.</template>
                            <template v-else-if="canBeRated">This game will not change your rating.</template>
                            <template v-else-if="account">Fischer random games are always casual.</template>
                            <template v-else>
                                <NuxtLink to="/login" class="text-primary-300 hover:underline">Log in</NuxtLink>
                                to play rated games.
                            </template>
                        </p>
                    </template>
                </div>
            </template>
        </Card>
        <LobbyCard :is-disabled="isWaiting" />
    </div>
</template>
