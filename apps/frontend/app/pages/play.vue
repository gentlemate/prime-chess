<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";
import Check from "@primeicons/vue/check";
import Copy from "@primeicons/vue/copy";
import Stopwatch from "@primeicons/vue/stopwatch";
import { ChessVariant, getSpeedCategory, type SideChoice, type TimeControl } from "@primechess/types";
import { gsap } from "gsap";
import type { OpponentType } from "~/utils/opponents";

definePageMeta({ title: "New game" });

const route = useRoute();
const requestUrl = useRequestURL();
const { account } = useAuth();
const { isLoading, hasError, invitedGameId, createLocalGame, createComputerGame, createOnlineGame, stopWaiting } =
    useCreateGame();
const { isSearching, hasSearchError, search, stopSearching } = useMatchmaking();
const hasQuickStart = useQuickStart();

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

const choiceStyle = {
    root: { class: "border-surface-700 bg-surface-900 border" },
    pcToggleButton: {
        root: { class: "min-w-0 border-0! bg-transparent!" },
        content: {
            class: "px-0! in-[.p-togglebutton-checked]:bg-primary-500/15! in-[.p-togglebutton-checked]:text-primary-300!",
        },
    },
};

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

const mainSpeedTypes: string[] = ["1+0", "3+0", "5+0", "10+0", "unlimited"];

const rings: string[] = ["inset-0", "inset-[12.5%]", "inset-1/4", "inset-[37.5%]"];

const ringsEl = ref<HTMLElement | null>(null);
const formEl = ref<HTMLElement | null>(null);
const waitingEl = ref<HTMLElement | null>(null);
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
const speedType = ref<string>(speeds.map(formatTimeControl).find((name) => name === route.query.speed) ?? "unlimited");
const customMinutes = ref<number | null>(null);
const customIncrement = ref<number | null>(0);
const hasMoreSpeeds = ref<boolean>(false);
const openedOptions = ref<string | null>(null);

const timeControl = computed<TimeControl | null>(() => {
    if (speedType.value === "custom") {
        return customMinutes.value
            ? { initial: customMinutes.value * 60, increment: customIncrement.value ?? 0 }
            : null;
    }

    return speeds.find((speed) => formatTimeControl(speed) === speedType.value) ?? null;
});
const isTimeMissing = computed<boolean>(() => speedType.value === "custom" && timeControl.value === null);
const timeName = computed<string>(() => (isTimeMissing.value ? "Custom" : formatTimeControl(timeControl.value)));
const speedOptions = computed(() => [
    ...speeds.map((speed) => {
        const name: string = formatTimeControl(speed);
        return { type: name, name, note: getSpeedName(getSpeedCategory(speed)) };
    }),
    ...(opponentType.value === "anybody" ? [] : [{ type: "unlimited", name: "Unlimited", note: "No clock" }]),
    {
        type: "custom",
        name: "Custom",
        note:
            speedType.value === "custom" && timeControl.value
                ? getSpeedName(getSpeedCategory(timeControl.value))
                : null,
    },
]);
const shownSpeedOptions = computed(() =>
    speedOptions.value.filter(({ type }) => hasMoreSpeeds.value || mainSpeedTypes.includes(type)),
);
const hiddenSpeed = computed(() =>
    hasMoreSpeeds.value || mainSpeedTypes.includes(speedType.value)
        ? null
        : speedOptions.value.find(({ type }) => type === speedType.value),
);

const isLastRow = (type: string): boolean =>
    opponentType.value === "anybody" && type === (hasMoreSpeeds.value ? "custom" : "10+0");

const canBeRated = computed<boolean>(
    () => opponentType.value === "anybody" && account.value !== null && variant.value.type === ChessVariant.Standard,
);
const isRated = computed<boolean>(() => canBeRated.value && wantsRated.value);
const hasSide = computed<boolean>(() => opponentType.value === "friend" || opponentType.value === "computer");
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
        waitingEl.value?.querySelector("input")?.select();
    }
};

const getDuration = (): number => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.25);

const showPanel = (el: Element, onComplete: () => void): void => {
    gsap.from(el, {
        opacity: 0,
        scale: 0.95,
        duration: getDuration(),
        delay: getDuration(),
        ease: "power2.out",
        clearProps: "opacity,transform",
        onComplete,
    });
};

const hidePanel = (el: Element, onComplete: () => void): void => {
    gsap.to(el, { opacity: 0, scale: 0.95, duration: getDuration(), ease: "power2.in", onComplete });
};

const toggleForm = (isShown: boolean): void => {
    if (!formEl.value) return;

    gsap.to(formEl.value, {
        autoAlpha: isShown ? 1 : 0,
        scale: isShown ? 1 : 0.95,
        duration: getDuration(),
        delay: isShown ? getDuration() : 0,
        ease: isShown ? "power2.out" : "power2.in",
        clearProps: isShown ? "opacity,visibility,transform" : "",
        overwrite: true,
    });
};

const focusPanel = (): void => {
    isCopied.value = false;
    waitingEl.value?.focus({ preventScroll: true });
    waitingEl.value?.scrollIntoView({ block: "nearest", behavior: "smooth" });
};

watch(isWaiting, (isStarted) => toggleForm(!isStarted));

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

onMounted(() => {
    if (isWaiting.value && formEl.value) gsap.set(formEl.value, { autoAlpha: 0, scale: 0.95 });
    if (!hasQuickStart.value) return;

    hasQuickStart.value = false;
    createGame();
});

onBeforeUnmount(() => {
    clearTimeout(copiedTimeout);
});

useAnimations(ringsEl, () => {
    const rotation = gsap.to(".sweep", { rotation: 360, duration: 9, ease: "none", repeat: -1, paused: true });

    return watch(
        isWaiting,
        (isStarted) => {
            rotation.paused(!isStarted);
            gsap.to(".sweep", { autoAlpha: isStarted ? 1 : 0, duration: 0.4 });
        },
        { immediate: true },
    );
});
</script>

<template>
    <div class="mx-auto grid w-full max-w-370 grid-cols-[minmax(0,1fr)] gap-5 p-4 lg:p-6">
        <Card
            class="border-surface-800 overflow-hidden border"
            :pt="{
                body: { class: 'max-sm:p-0!' },
                content: { class: 'relative grid sm:min-h-160 grid-cols-[minmax(0,1fr)] place-items-center sm:py-5' },
            }"
        >
            <template #content>
                <div ref="ringsEl" class="absolute aspect-square w-[max(100%,64rem)]" aria-hidden="true">
                    <div
                        v-for="ring in rings"
                        :key="ring"
                        :class="['border-primary-400/20 absolute rounded-full border', ring]"
                    ></div>
                    <div
                        class="sweep to-primary-500/20 invisible absolute inset-0 rounded-full bg-conic from-transparent from-72%"
                    ></div>
                </div>

                <Transition :css="false" @enter="showPanel" @leave="hidePanel" @afterEnter="focusPanel">
                    <div
                        v-if="isWaiting"
                        ref="waitingEl"
                        tabindex="-1"
                        class="from-surface-950 relative col-start-1 row-start-1 grid w-full max-w-md justify-items-center gap-4 rounded-2xl bg-radial-[closest-side] from-60% to-transparent p-8 text-center outline-none"
                        aria-live="polite"
                    >
                        <span class="bg-primary/15 text-primary grid size-16 place-items-center rounded-full">
                            <component :is="opponent.icon" class="size-7!" />
                        </span>
                        <h2 class="text-xl font-semibold text-white">
                            {{ isSearching ? "Looking for an opponent" : "Send this link to your friend" }}
                        </h2>
                        <InputGroup v-if="!isSearching">
                            <InputText :modelValue="inviteLink" readonly aria-label="Invite link" />
                            <Button class="shrink-0 font-semibold!" @click="copyLink">
                                <Check v-if="isCopied" />
                                <Copy v-else />
                                {{ isCopied ? "Copied" : "Copy" }}
                            </Button>
                        </InputGroup>
                        <div class="flex flex-wrap justify-center gap-2">
                            <Tag severity="secondary">{{ variant.name }}</Tag>
                            <Tag severity="info">
                                <Stopwatch />
                                {{ timeName }}
                            </Tag>
                            <Tag v-if="isSearching" severity="secondary">{{ isRated ? "Rated" : "Casual" }}</Tag>
                        </div>
                        <p class="text-surface-300 flex items-center gap-2.5">
                            <span class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"></span>
                            {{ isSearching ? "The game starts as soon as we find one" : "Waiting for your friend" }}
                        </p>
                        <Button
                            severity="secondary"
                            variant="outlined"
                            @click="isSearching ? stopSearching() : stopWaiting()"
                        >
                            Cancel
                        </Button>
                    </div>
                </Transition>

                <div
                    ref="formEl"
                    :inert="isWaiting"
                    class="before:from-surface-950 relative isolate col-start-1 row-start-1 flex w-full max-w-md flex-col gap-5 p-4.5 before:absolute before:-inset-x-1/3 before:-inset-y-[15%] before:-z-10 before:bg-radial-[closest-side] before:from-60% before:to-transparent"
                >
                    <h1 class="text-2xl font-bold tracking-tighter text-white">Create a game</h1>
                    <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Opponent">
                        <label
                            v-for="option in opponents"
                            :key="option.type"
                            :for="`opponent-${option.type}`"
                            class="border-surface-700 bg-surface-900 text-surface-200 hover:border-primary-400 has-focus-visible:outline-primary-400 has-checked:border-primary-400 has-checked:bg-primary-500/15 has-checked:text-primary-300 flex cursor-pointer items-start justify-between gap-2 rounded-lg border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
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
                            />
                        </label>
                    </div>

                    <div v-if="opponentType === 'computer'" class="flex flex-col gap-2">
                        <span class="text-surface-400 text-sm">Level</span>
                        <div class="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Level">
                            <label
                                v-for="option in levels"
                                :key="option"
                                :for="`level-${option}`"
                                class="border-surface-700 bg-surface-900 text-surface-200 hover:border-primary-400 has-focus-visible:outline-primary-400 has-checked:border-primary-400 has-checked:bg-primary-500/15 has-checked:text-primary-300 relative grid h-10 cursor-pointer place-items-center rounded-lg border font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                            >
                                {{ option }}
                                <RadioButton
                                    v-model="level"
                                    :inputId="`level-${option}`"
                                    name="level"
                                    :value="option"
                                    class="sr-only!"
                                />
                            </label>
                        </div>
                    </div>

                    <div class="flex flex-col gap-2">
                        <span class="text-surface-400 text-sm">Speed</span>
                        <div class="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Speed">
                            <label
                                v-for="speed in shownSpeedOptions"
                                :key="speed.type"
                                :for="`speed-${speed.type}`"
                                :class="isLastRow(speed.type) ? 'col-span-3' : 'col-span-2'"
                                class="border-surface-700 bg-surface-900 text-surface-200 hover:border-primary-400 has-focus-visible:outline-primary-400 has-checked:border-primary-400 has-checked:bg-primary-500/15 has-checked:text-primary-300 relative grid min-h-14.5 cursor-pointer content-center justify-items-center rounded-lg border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 max-sm:px-0"
                            >
                                <span class="font-semibold">{{ speed.name }}</span>
                                <span v-if="speed.note" class="text-xs opacity-75">{{ speed.note }}</span>
                                <RadioButton
                                    v-model="speedType"
                                    :inputId="`speed-${speed.type}`"
                                    name="speed"
                                    :value="speed.type"
                                    class="sr-only!"
                                />
                            </label>
                            <Button
                                severity="secondary"
                                variant="outlined"
                                :class="[
                                    opponentType === 'anybody' ? 'col-span-3' : 'col-span-2',
                                    { 'border-primary-400! bg-primary-500/15! text-primary-300!': hiddenSpeed },
                                ]"
                                class="grid! min-h-14.5 content-center justify-items-center gap-0! rounded-lg! text-base! max-sm:px-0!"
                                :aria-expanded="hasMoreSpeeds"
                                @click="hasMoreSpeeds = !hasMoreSpeeds"
                            >
                                <span class="font-semibold">{{
                                    hiddenSpeed ? timeName : hasMoreSpeeds ? "Less" : "More"
                                }}</span>
                                <span v-if="hiddenSpeed?.note" class="text-xs opacity-75">{{ hiddenSpeed.note }}</span>
                            </Button>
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
                                    showButtons
                                    fluid
                                />
                            </label>
                        </div>
                    </div>

                    <div v-if="canBeRated" class="flex items-center justify-between gap-3">
                        <label for="rated" class="cursor-pointer">Rated game</label>
                        <ToggleSwitch v-model="wantsRated" inputId="rated" />
                    </div>
                    <p v-else-if="opponentType === 'anybody'" class="text-surface-400 text-sm">
                        <template v-if="account">Fischer random games are always casual.</template>
                        <template v-else>
                            <NuxtLink to="/login" class="text-primary-300 hover:underline">Log in</NuxtLink>
                            to play rated games.
                        </template>
                    </p>

                    <Message v-if="hasError" severity="error"
                        >The game could not be created. Try again in a moment.</Message
                    >
                    <Message v-if="hasSearchError" severity="error"
                        >The search could not start. Try again in a moment.</Message
                    >

                    <Button
                        size="large"
                        fluid
                        class="font-semibold!"
                        :loading="isLoading"
                        :disabled="isTimeMissing"
                        @click="createGame"
                    >
                        <Bolt v-if="!isLoading" />
                        {{ opponent.action }}
                    </Button>

                    <Accordion v-model:value="openedOptions" class="border-surface-800 border-t">
                        <AccordionPanel value="options" class="border-0!">
                            <AccordionHeader class="bg-transparent! px-0! pb-0!">More options</AccordionHeader>
                            <AccordionContent
                                :pt="{ content: { class: 'grid gap-4 bg-transparent! px-0! pt-4! pb-0!' } }"
                            >
                                <div class="flex flex-col gap-2">
                                    <span class="text-surface-400 text-sm">Variant</span>
                                    <Select
                                        v-model="variant"
                                        :options="variants"
                                        optionLabel="name"
                                        fluid
                                        aria-label="Variant"
                                    />
                                </div>
                                <div v-if="hasSide" class="flex flex-col gap-2">
                                    <span class="text-surface-400 text-sm">Your side</span>
                                    <SelectButton
                                        v-model="side"
                                        :options="sides"
                                        optionLabel="name"
                                        optionValue="type"
                                        :allowEmpty="false"
                                        fluid
                                        aria-label="Your side"
                                        :pt="choiceStyle"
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
                                        fluid
                                        aria-label="Opponent rating"
                                        :pt="choiceStyle"
                                    />
                                </div>
                            </AccordionContent>
                        </AccordionPanel>
                    </Accordion>
                </div>
            </template>
        </Card>
        <LobbyCard :isDisabled="isWaiting" />
    </div>
</template>
