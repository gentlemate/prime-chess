<script setup lang="ts">
import Bell from "@primeicons/vue/bell";
import BellSlash from "@primeicons/vue/bell-slash";
import Send from "@primeicons/vue/send";
import type { ChatMessage } from "@primechess/types";

const props = defineProps<{
    messages: ChatMessage[];
    playerIndex?: number;
    send: (text: string) => Promise<boolean>;
}>();

const isMuted = defineModel<boolean>("isMuted", { required: true });

const listEl = ref<HTMLElement | null>(null);
const text = ref<string>("");
const isSending = ref<boolean>(false);
const hasError = ref<boolean>(false);

const submit = async (): Promise<void> => {
    const message: string = text.value.trim();
    if (!message || isSending.value) return;

    isSending.value = true;
    hasError.value = !(await props.send(message));
    if (!hasError.value) text.value = "";
    isSending.value = false;
};

const scrollToEnd = (): void => {
    listEl.value?.scrollTo({ top: listEl.value.scrollHeight });
};

watch([() => props.messages.length, isMuted], scrollToEnd, { flush: "post" });
onMounted(scrollToEnd);
</script>

<template>
    <div class="flex min-h-0 flex-1 flex-col gap-3">
        <p v-if="isMuted" class="text-surface-400 flex-1 text-sm">
            Your opponent is muted. Unmute them to see the messages.
        </p>
        <ol
            v-else-if="messages.length > 0"
            ref="listEl"
            class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto max-lg:max-h-60"
            aria-live="polite"
            aria-label="Messages"
        >
            <li
                v-for="message in messages"
                :key="message.id"
                :class="[
                    'max-w-[85%] rounded-lg px-3 py-1.5 text-sm wrap-anywhere',
                    message.playerIndex === playerIndex
                        ? 'bg-primary-500/15 text-primary-100 self-end'
                        : 'bg-surface-800 text-surface-100 self-start',
                ]"
            >
                <span class="sr-only">{{ message.playerIndex === playerIndex ? "You:" : "Opponent:" }}</span>
                {{ message.text }}
            </li>
        </ol>
        <p v-else class="text-surface-400 flex-1 text-sm">No messages yet. Only you and your opponent can read them.</p>

        <Message v-if="hasError" severity="error" size="small">Message not sent. Try again in a moment.</Message>
        <form class="flex gap-2" @submit.prevent="submit">
            <InputGroup>
                <InputText
                    v-model="text"
                    maxlength="200"
                    placeholder="Write a message"
                    aria-label="Message"
                    autocomplete="off"
                    :disabled="isMuted"
                />
                <Button
                    type="submit"
                    iconOnly
                    class="shrink-0"
                    aria-label="Send"
                    :disabled="!text.trim() || isSending || isMuted"
                >
                    <Send />
                </Button>
            </InputGroup>
            <Button
                v-tooltip.top="isMuted ? 'Unmute your opponent' : 'Mute your opponent'"
                severity="secondary"
                variant="outlined"
                iconOnly
                class="shrink-0"
                aria-label="Mute your opponent"
                :aria-pressed="isMuted"
                @click="isMuted = !isMuted"
            >
                <BellSlash v-if="isMuted" />
                <Bell v-else />
            </Button>
        </form>
    </div>
</template>
