import tailwindcss from "@tailwindcss/vite";
import Aura from "@primeuix/themes/aura";

const apiProxyUrl: string | undefined = process.env.API_PROXY_URL;

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    compatibilityDate: "2025-07-15",
    devtools: { enabled: false },
    runtimeConfig: {
        public: {
            apiBaseUrl: process.env.API_BASE_URL,
            PRIMEUI_LICENSE: "",
        },
    },
    app: {
        head: {
            title: "prime-chess",
            htmlAttrs: { lang: "en", class: "p-dark" },
        },
    },
    css: ["@fontsource-variable/jetbrains-mono/wght.css", "~/app.css"],
    vite: {
        plugins: [tailwindcss()],
    },
    ...(apiProxyUrl && {
        nitro: { preset: "node-listener", serveStatic: true },
        routeRules: { "/api/**": { proxy: `${apiProxyUrl}/**` } },
    }),
    modules: ["@primevue/nuxt-module", "@pinia/nuxt"],
    primevue: {
        options: {
            theme: {
                preset: Aura,
                options: {
                    darkModeSelector: ".p-dark",
                },
            },
        },
    },
});
