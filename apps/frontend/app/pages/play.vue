<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";
import Check from "@primeicons/vue/check";
import Copy from "@primeicons/vue/copy";
import Desktop from "@primeicons/vue/desktop";
import FaceSmile from "@primeicons/vue/face-smile";
import MicrochipAi from "@primeicons/vue/microchip-ai";
import Users from "@primeicons/vue/users";
import { ChessVariant } from "@primechess/types";
import { gsap } from "gsap";

definePageMeta({ title: "Create a game" });

type OpponentType = "local" | "friend" | "anybody" | "computer";

const route = useRoute();
const requestUrl = useRequestURL();
const { isLoading, hasError, invitedGameId, createLocalGame, createOnlineGame, stopWaiting } = useCreateGame();

const opponents = [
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
        type: "anybody" as OpponentType,
        name: "Anybody",
        note: "Coming soon",
        icon: markRaw(Users),
        isAvailable: false,
        heading: "",
        description: "",
        action: "",
    },
    {
        type: "computer" as OpponentType,
        name: "Computer",
        note: "Coming soon",
        icon: markRaw(MicrochipAi),
        isAvailable: false,
        heading: "",
        description: "",
        action: "",
    },
];

const variants = [
    { name: "Standard", type: ChessVariant.Standard },
    { name: "Fischer random", type: ChessVariant.FischerRandom },
];

const speeds = [
    { name: "1+0", category: "Bullet" },
    { name: "3+0", category: "Blitz" },
    { name: "5+0", category: "Blitz" },
    { name: "10+0", category: "Rapid" },
];

const rings: string[] = ["inset-0", "inset-[12.5%]", "inset-1/4", "inset-[37.5%]"];

const ringsEl = ref<HTMLElement | null>(null);
const inviteEl = ref<HTMLElement | null>(null);
const opponentType = ref<OpponentType>(route.query.opponent === "friend" ? "friend" : "local");
const opponent = computed(() => opponents.find((option) => option.type === opponentType.value)!);
const variant = ref(variants[0]!);

const isWaiting = computed<boolean>(() => invitedGameId.value !== null);
const inviteLink = computed<string>(() => `${requestUrl.origin}/online/${invitedGameId.value}`);
const isCopied = ref<boolean>(false);
let copiedTimeout: ReturnType<typeof setTimeout> | undefined;

const createGame = async (): Promise<void> => {
    if (opponent.value.type === "friend") {
        await createOnlineGame(variant.value.type);
    } else {
        await createLocalGame(variant.value.type);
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

onBeforeUnmount(() => {
    clearTimeout(copiedTimeout);
});

useAnimations(ringsEl, () => {
    gsap.to(".sweep", { rotation: 360, duration: 9, ease: "none", repeat: -1 });
});
</script>

<template>
    <div
        class="mx-auto grid min-h-full w-full max-w-370 grid-rows-[auto_1fr] gap-5 p-4 lg:p-6 xl:grid-cols-[26rem_minmax(0,1fr)] xl:grid-rows-[1fr]"
    >
        <Card
            class="border-surface-800 border"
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

                <div class="flex flex-col gap-2">
                    <span class="text-surface-400 flex items-center justify-between text-sm">
                        Speed
                        <Tag severity="secondary">Coming soon</Tag>
                    </span>
                    <div class="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Speed">
                        <label
                            v-for="speed in speeds"
                            :key="speed.name"
                            :for="`speed-${speed.name}`"
                            class="border-surface-700 bg-surface-900 text-surface-200 relative grid cursor-not-allowed justify-items-center rounded-lg border p-3 opacity-45"
                        >
                            <span class="text-lg font-semibold">{{ speed.name }}</span>
                            <span class="text-xs">{{ speed.category }}</span>
                            <RadioButton
                                :inputId="`speed-${speed.name}`"
                                name="speed"
                                :value="speed.name"
                                disabled
                                class="sr-only!"
                            />
                        </label>
                    </div>
                </div>

                <Message v-if="hasError" severity="error"
                    >The game could not be created. Try again in a moment.</Message
                >

                <Button
                    size="large"
                    fluid
                    class="mt-auto font-semibold!"
                    :loading="isLoading"
                    :disabled="isWaiting"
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
                content: { class: 'relative grid min-h-96 flex-1 place-items-center xl:min-h-128' },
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
                    <template v-if="isWaiting">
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
                        <Tag severity="info">{{ variant.name }}</Tag>
                    </template>
                </div>
            </template>
        </Card>
    </div>
</template>
