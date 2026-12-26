<script setup lang="ts">
import Refresh from "@primeicons/vue/refresh";
import type { UnwrapNestedRefs } from "vue";

defineProps<{
    game: UnwrapNestedRefs<ReturnType<typeof useOnlineGame>>;
}>();
</script>

<template>
    <Button v-if="game.rematchGameId" fluid class="font-semibold!" @click="navigateTo(`/games/${game.rematchGameId}`)">
        {{ game.isSpectating ? "Watch the rematch" : "Go to the rematch" }}
    </Button>
    <div v-else-if="game.isRematchReceived" class="grid grid-cols-2 gap-2">
        <p class="col-span-2 text-center font-medium text-white">Your opponent wants a rematch</p>
        <Button class="font-semibold!" @click="game.offerRematch">Accept</Button>
        <Button severity="secondary" variant="outlined" @click="game.declineRematch">Decline</Button>
    </div>
    <div v-else-if="game.isRematchOffered" class="grid grid-cols-2 gap-2">
        <Button disabled class="font-semibold!">Rematch offered</Button>
        <Button severity="secondary" variant="outlined" @click="game.declineRematch">Cancel</Button>
    </div>
    <Button v-else fluid class="font-semibold!" @click="game.offerRematch">
        <Refresh />
        Rematch
    </Button>
</template>
