import type { Account } from "@primechess/types";

export default defineNuxtPlugin(async () => {
    const { account } = useAuth();
    const { cookie } = useRequestHeaders(["cookie"]);
    const { apiBaseUrl } = useRuntimeConfig().public;

    if (!cookie?.includes("prime-chess-session=")) return;

    try {
        const data = await $fetch<{ account: Account | null }>(`${apiBaseUrl}/auth/me`, {
            headers: { cookie },
            timeout: 3000,
        });
        account.value = data.account;
    } catch (error) {
        console.error("Failed to load the account.", error);
    }
});
