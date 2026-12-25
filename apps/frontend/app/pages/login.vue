<script setup lang="ts">
definePageMeta({ title: "Log in", middleware: "logged-out" });

const { isLoading, errors, login } = useAuth();

const identifier = ref<string>("");
const password = ref<string>("");
</script>

<template>
    <AuthSplit
        title="Welcome back"
        description="Log in to play under your name."
        @submit="login({ identifier, password: password ?? '' })"
    >
        <FormField id="identifier" label="Email or username">
            <InputText
                id="identifier"
                v-model="identifier"
                size="large"
                fluid
                autocomplete="username"
                autocapitalize="none"
                spellcheck="false"
            />
        </FormField>
        <FormField id="password" label="Password">
            <InputPassword id="password" v-model="password" size="large" fluid autocomplete="current-password" />
        </FormField>
        <Message v-if="errors.form" severity="error">{{ errors.form }}</Message>
        <Button
            type="submit"
            label="Log in"
            size="large"
            fluid
            class="font-semibold!"
            :loading="isLoading"
            :disabled="!identifier || !password"
        />
        <template #footer>
            No account yet?
            <NuxtLink to="/register" class="text-primary-300 hover:underline">Create one</NuxtLink>
        </template>
    </AuthSplit>
</template>
