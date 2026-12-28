<script setup lang="ts">
import type { StartingRating } from "@primechess/types";

definePageMeta({ title: "Create an account", middleware: "logged-out" });

const levels: { name: string; rating: StartingRating }[] = [
    { name: "New to chess", rating: 800 },
    { name: "I know the rules", rating: 1200 },
    { name: "Club player", rating: 1600 },
];

const { isLoading, errors, register } = useAuth();

const username = ref<string>("");
const email = ref<string>("");
const password = ref<string>("");
const startingRating = ref<StartingRating>(1200);
const hasDemoGames = ref<boolean>(true);

const submit = (): Promise<void> =>
    register({
        username: username.value,
        email: email.value,
        password: password.value ?? "",
        startingRating: startingRating.value,
        hasDemoGames: hasDemoGames.value,
    });
</script>

<template>
    <AuthSplit title="Create your account" description="Play under your own name and keep your games." @submit="submit">
        <FormField id="username" label="Username" :error="errors.username">
            <InputText
                id="username"
                v-model="username"
                size="large"
                fluid
                autocomplete="username"
                maxlength="20"
                :invalid="!!errors.username"
                aria-describedby="username-error"
            />
        </FormField>
        <FormField id="email" label="Email" :error="errors.email">
            <InputText
                id="email"
                v-model="email"
                type="email"
                size="large"
                fluid
                autocomplete="email"
                :invalid="!!errors.email"
                aria-describedby="email-error"
            />
        </FormField>
        <FormField id="password" label="Password" :error="errors.password">
            <InputPassword
                id="password"
                v-model="password"
                size="large"
                fluid
                autocomplete="new-password"
                :invalid="!!errors.password"
                aria-describedby="password-error"
            />
        </FormField>
        <div class="grid gap-1.5">
            <span class="text-surface-300 text-sm">Your level</span>
            <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Your level">
                <label
                    v-for="level in levels"
                    :key="level.rating"
                    :for="`level-${level.rating}`"
                    class="border-surface-700 bg-surface-900 text-surface-200 hover:border-primary-400 has-focus-visible:outline-primary-400 has-checked:border-primary-400 has-checked:bg-primary-500/15 has-checked:text-primary-300 relative grid cursor-pointer content-start justify-items-center rounded-lg border px-2 py-2.5 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                >
                    <span class="font-semibold">{{ level.rating }}</span>
                    <span class="text-xs opacity-75">{{ level.name }}</span>
                    <RadioButton
                        v-model="startingRating"
                        :inputId="`level-${level.rating}`"
                        name="level"
                        :value="level.rating"
                        class="sr-only!"
                    />
                </label>
            </div>
        </div>
        <div class="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-0.5">
            <Checkbox v-model="hasDemoGames" inputId="demo-games" binary aria-describedby="demo-games-description" />
            <label for="demo-games" class="cursor-pointer text-white">Add demo games</label>
            <p id="demo-games-description" class="text-surface-400 col-start-2 text-sm">
                Fill your profile with a year of sample games.
            </p>
        </div>
        <Message v-if="errors.form" severity="error">{{ errors.form }}</Message>
        <Button
            type="submit"
            label="Create account"
            size="large"
            fluid
            class="font-semibold!"
            :loading="isLoading"
            :disabled="!username || !email || !password"
        />
        <template #footer>
            Already have an account?
            <NuxtLink to="/login" class="text-primary-300 hover:underline">Log in</NuxtLink>
        </template>
    </AuthSplit>
</template>
