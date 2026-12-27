import type { Account } from "@primechess/types";
import { ApiError, ApiService } from "~/services/ApiService";
import { RealtimeService } from "~/services/RealtimeService";
import type { AccountDetails, Credentials } from "~/types/Credentials";

export function useAuth() {
    const store = useChessStore();
    const account = useState<Account | null>("account", () => null);
    const isLoading = ref<boolean>(false);
    const errors = ref<Record<string, string>>({});

    async function submit(action: () => Promise<Account>): Promise<void> {
        isLoading.value = true;
        errors.value = {};

        try {
            account.value = await action();
            RealtimeService.reconnect();
            await navigateTo("/");
        } catch (error) {
            errors.value = getErrors(error);
        } finally {
            isLoading.value = false;
        }
    }

    function getErrors(error: unknown): Record<string, string> {
        if (error instanceof ApiError && error.status === 422) {
            return Object.fromEntries(error.errors.map(({ field, message }) => [field ?? "form", message]));
        }

        if (error instanceof ApiError && error.status === 400) return { form: "Wrong email, username or password." };

        if (error instanceof ApiError && error.status === 429) {
            return { form: "Too many attempts. Try again in a few minutes." };
        }

        console.error("Failed to reach the account.", error);
        return { form: "Something went wrong. Try again in a moment." };
    }

    async function logout(): Promise<void> {
        try {
            await ApiService.logout();
            account.value = null;
            RealtimeService.reconnect();
            if (store.game?.type === "online") store.clearGame();
            await navigateTo("/");
        } catch (error) {
            console.error("Failed to log out.", error);
        }
    }

    return {
        account,
        isLoading,
        errors,
        register: (details: AccountDetails) => submit(() => ApiService.register(details)),
        login: (credentials: Credentials) => submit(() => ApiService.login(credentials)),
        logout,
    };
}
