<script setup lang="ts">
import { NuxtLink } from "#components";
import Bolt from "@primeicons/vue/bolt";
import Cog from "@primeicons/vue/cog";
import Home from "@primeicons/vue/home";
import PlayCircle from "@primeicons/vue/play-circle";
import SidebarIcon from "@primeicons/vue/sidebar";
import SignIn from "@primeicons/vue/sign-in";
import SignOut from "@primeicons/vue/sign-out";
import Trophy from "@primeicons/vue/trophy";
import User from "@primeicons/vue/user";

const route = useRoute();
const store = useChessStore();
const { isSettingsOpen } = useSettings();
const { account, logout } = useAuth();
const gameTitle = useCurrentGameTitle();

const isOpen = ref<boolean>(true);
const isCompact = ref<boolean>(false);
const isReady = ref<boolean>(false);
const accountMenu = ref<{ toggle: (event: Event) => void } | null>(null);
const accountActions = [{ label: "Log out", icon: markRaw(SignOut), command: logout }];
let compactQuery: MediaQueryList | null = null;

const isCollapsed = computed<boolean>(() => !isOpen.value && !isCompact.value);

const title = computed<string>(() => {
    if (gameTitle.value?.title && gameTitle.value.path === route.path) return gameTitle.value.title;

    return (route.meta.title as string | undefined) ?? "prime-chess";
});

const liveGamePath = computed<string | null>(() => (store.liveGame ? getGamePath(store.liveGame) : null));

const canResume = computed<boolean>(() => liveGamePath.value !== null && route.path !== liveGamePath.value);

const homeLinks = [{ label: "Home", to: "/", icon: markRaw(Home), isLive: false }];

const playLinks = computed(() => {
    const items = [{ label: "New game", to: "/play", icon: markRaw(Bolt), isLive: false }];

    if (liveGamePath.value) {
        items.push({
            label: "Resume game",
            to: liveGamePath.value,
            icon: markRaw(PlayCircle),
            isLive: true,
        });
    }

    return items;
});

const playerLinks = computed(() => {
    const items = [{ label: "Rankings", to: "/rankings", icon: markRaw(Trophy), isLive: false }];

    if (account.value) {
        items.unshift({
            label: "Profile",
            to: `/profile/${account.value.username}`,
            icon: markRaw(User),
            isLive: false,
        });
    }

    return items;
});

const linkGroups = computed(() => [
    { label: null, links: homeLinks },
    { label: "Play", links: playLinks.value },
    { label: "Players", links: playerLinks.value },
]);

const updateCompact = (): void => {
    isCompact.value = compactQuery?.matches ?? false;
    isOpen.value = !isCompact.value;
    isReady.value = true;
};

useHead({
    title: () => (title.value === "prime-chess" ? title.value : `${title.value} - prime-chess`),
});

onMounted(() => {
    compactQuery = window.matchMedia("(max-width: 1023px)");
    compactQuery.addEventListener("change", updateCompact);
    updateCompact();
});

onBeforeUnmount(() => {
    compactQuery?.removeEventListener("change", updateCompact);
});

watch(
    () => route.path,
    () => {
        if (isCompact.value) isOpen.value = false;
    },
);
</script>

<template>
    <SidebarLayout class="h-dvh min-h-0! overflow-hidden bg-transparent!">
        <Sidebar
            id="main"
            v-model:open="isOpen"
            :collapsible="isCompact ? 'offcanvas' : 'icon'"
            :overlay="isCompact"
            iconWidth="calc(3.5rem + 1px)"
            :class="['[--p-sidebar-menu-button-icon-only-width:2.5rem]', { 'max-lg:hidden!': !isReady }]"
        >
            <SidebarSpacer />
            <SidebarAside>
                <SidebarPanel>
                    <SidebarHeader class="h-15 justify-center">
                        <NuxtLink to="/" class="flex h-10 items-center gap-2.5 overflow-hidden text-white">
                            <span class="bg-primary/15 grid size-10 shrink-0 place-items-center rounded-lg p-1.5">
                                <img src="/images/nuxt.svg" alt="" />
                            </span>
                            <strong v-show="isOpen" class="text-lg tracking-tight whitespace-nowrap"
                                >prime-chess</strong
                            >
                        </NuxtLink>
                    </SidebarHeader>
                    <SidebarContent>
                        <SidebarGroup
                            v-for="group in linkGroups"
                            :key="group.label ?? 'home'"
                            class="transition-[padding] duration-250"
                            :class="{ 'pb-0! not-first:pt-0!': isCollapsed }"
                        >
                            <SidebarGroupLabel
                                v-if="group.label"
                                class="overflow-hidden transition-all! duration-250!"
                                :class="{ 'h-0!': isCollapsed }"
                                >{{ group.label }}</SidebarGroupLabel
                            >
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    <SidebarMenuItem v-for="link in group.links" :key="link.to">
                                        <SidebarMenuButton
                                            :as="NuxtLink"
                                            :to="link.to"
                                            :isActive="route.path === link.to"
                                            class="min-h-10 px-2.75! [&_svg]:size-4.5! [&_svg]:shrink-0"
                                            :class="{
                                                'bg-primary-500/15! text-primary-300! [&_svg]:text-primary-300! font-semibold':
                                                    route.path === link.to,
                                            }"
                                            v-tooltip.right="isOpen ? undefined : link.label"
                                        >
                                            <component :is="link.icon" />
                                            <span class="flex-1">{{ link.label }}</span>
                                            <span
                                                v-if="link.isLive && isOpen"
                                                class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"
                                            ></span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>
                    <SidebarFooter>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    class="min-h-10 px-2.75! [&_svg]:size-4.5! [&_svg]:shrink-0"
                                    v-tooltip.right="isOpen ? undefined : 'Settings'"
                                    @click="isSettingsOpen = true"
                                >
                                    <Cog />
                                    <span>Settings</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    v-if="account"
                                    class="min-h-10 px-2.75! [&_svg]:size-4.5! [&_svg]:shrink-0"
                                    aria-haspopup="true"
                                    v-tooltip.right="isOpen ? undefined : account.username"
                                    @click="accountMenu?.toggle($event)"
                                >
                                    <User />
                                    <span class="truncate">{{ account.username }}</span>
                                </SidebarMenuButton>
                                <SidebarMenuButton
                                    v-else
                                    :as="NuxtLink"
                                    to="/login"
                                    :isActive="route.path === '/login'"
                                    class="min-h-10 px-2.75! [&_svg]:size-4.5! [&_svg]:shrink-0"
                                    :class="{
                                        'bg-primary-500/15! text-primary-300! [&_svg]:text-primary-300! font-semibold':
                                            route.path === '/login',
                                    }"
                                    v-tooltip.right="isOpen ? undefined : 'Log in'"
                                >
                                    <SignIn />
                                    <span>Log in</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarFooter>
                </SidebarPanel>
            </SidebarAside>
        </Sidebar>

        <button
            v-if="isCompact && isOpen"
            type="button"
            class="bg-surface-950/75 fixed inset-0 z-15"
            aria-label="Close menu"
            @click="isOpen = false"
        ></button>

        <SidebarMain class="flex min-w-0 flex-col overflow-y-auto bg-transparent!">
            <header
                class="border-surface-800 bg-surface-950/90 sticky top-0 z-10 flex min-h-15 shrink-0 items-center gap-3 border-b px-4 lg:px-6"
            >
                <SidebarTrigger
                    target="main"
                    aria-label="Toggle sidebar"
                    class="text-surface-300! hover:bg-surface-800! size-10 border-0! bg-transparent!"
                >
                    <SidebarIcon />
                </SidebarTrigger>
                <span class="min-w-0 flex-1 truncate font-semibold text-white">{{ title }}</span>
                <Button
                    v-if="canResume"
                    severity="secondary"
                    variant="outlined"
                    size="small"
                    class="font-semibold!"
                    @click="navigateTo(liveGamePath!)"
                >
                    <span class="bg-primary-400 size-2 shrink-0 rounded-full motion-safe:animate-pulse"></span>
                    Resume game
                </Button>
                <Button
                    v-if="route.path !== '/play'"
                    size="small"
                    class="font-semibold!"
                    :class="{ 'max-sm:hidden!': canResume }"
                    @click="navigateTo('/play')"
                >
                    <Bolt />
                    Play now
                </Button>
            </header>

            <div class="min-h-0 flex-1">
                <slot />
            </div>
        </SidebarMain>

        <Settings />
        <Menu ref="accountMenu" :model="accountActions" popup />
    </SidebarLayout>
</template>
