<script setup lang="ts">
import Bolt from "@primeicons/vue/bolt";
import History from "@primeicons/vue/history";
import UserPlus from "@primeicons/vue/user-plus";
import { gsap } from "gsap";

definePageMeta({ title: "Home" });

const store = useChessStore();
const { account } = useAuth();
const { liveGames, now } = useLiveGames();
const replay = reactive(useReplay(operaGame, 17));

const isHydrating: boolean = useNuxtApp().isHydrating ?? false;
const pageEl = ref<HTMLElement | null>(null);

const continuedGameId: string | undefined = store.liveGame?.id;
const continuedGame = computed(() => (store.game?.id === continuedGameId ? store.game : null));

const replayMove = computed<string>(() =>
    replay.activeMove?.algebraic ? getMoveLabel(replay.activeMove.algebraic, replay.halfmoveIndex) : "Start",
);

useAnimations(pageEl, () => {
    if (!isHydrating) {
        gsap.from(".reveal", { y: 18, opacity: 0, duration: 0.45, ease: "power3.out", stagger: 0.07 });
    }
});
</script>

<template>
    <div ref="pageEl" class="mx-auto grid w-full max-w-370 gap-5 p-4 lg:p-6">
        <Card
            class="reveal border-surface-800 overflow-hidden border bg-[radial-gradient(38rem_24rem_at_76%_62%,color-mix(in_srgb,var(--p-primary-500)_16%,transparent),transparent_70%)]!"
            :pt="{ body: { class: 'p-0!' }, content: { class: 'grid lg:min-h-100 lg:grid-cols-2' } }"
        >
            <template #content>
                <div class="flex flex-col items-start justify-center gap-5 p-6 lg:p-11">
                    <h1 class="text-4xl font-bold tracking-tighter text-white xl:text-6xl">Your move</h1>
                    <p class="text-surface-400 max-w-md text-base">Start a quick game below, or set up your own.</p>
                    <div class="flex flex-wrap gap-3">
                        <Button size="large" class="font-semibold!" @click="navigateTo('/play')">
                            <Bolt />
                            Start playing
                        </Button>
                        <Button
                            v-if="account"
                            severity="secondary"
                            variant="outlined"
                            size="large"
                            class="font-semibold!"
                            @click="navigateTo({ path: `/profile/${account.username}`, query: { tab: 'games' } })"
                        >
                            <History />
                            Review your games
                        </Button>
                        <Button
                            v-else
                            severity="secondary"
                            variant="outlined"
                            size="large"
                            class="font-semibold!"
                            @click="navigateTo('/register')"
                        >
                            <UserPlus />
                            Create an account
                        </Button>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Tag severity="success">Replay: Opera Game, 1858</Tag>
                        <Tag severity="info">{{ replayMove }}</Tag>
                        <Tag v-if="replay.isFinished" severity="danger">Checkmate</Tag>
                    </div>
                </div>
                <ReplayBoard :replay="replay" />
            </template>
        </Card>

        <template v-if="continuedGame">
            <ContinueLocalGame v-if="continuedGame.type === 'local'" class="reveal" :state="continuedGame.state" />
            <ContinueComputerGame
                v-else-if="continuedGame.computer"
                class="reveal"
                v-bind="continuedGame.computer"
                :state="continuedGame.state"
            />
            <ContinueOnlineGame v-else class="reveal" :game-id="continuedGame.id" :state="continuedGame.state" />
        </template>

        <ConfirmModal />

        <QuickPlay class="reveal" />

        <HomeRatings v-if="account" :key="account.id" :account="account" />

        <section v-if="liveGames.length > 0" class="grid gap-4" aria-labelledby="live-games">
            <h2 id="live-games" class="flex items-center gap-2.5 text-xl font-semibold text-white">
                <span class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"></span>
                Live now
            </h2>
            <div class="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-3">
                <LiveGameCard v-for="game in liveGames" :key="game.id" :game="game" :now="now" />
            </div>
        </section>

        <div class="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
            <RecentGames v-if="account" :key="account.id" class="reveal lg:col-span-2" :account="account" />
            <TrackProgress v-else class="reveal lg:col-span-2" />
            <TopPlayers class="reveal" />
        </div>
    </div>
</template>
