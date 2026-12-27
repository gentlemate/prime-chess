import app from "@adonisjs/core/services/app";
import { defineConfig } from "@adonisjs/core/http";

/**
 * The configuration settings used by the HTTP server
 */
export const http = defineConfig({
    generateRequestId: true,
    trustProxy: ["loopback", "uniquelocal"],
    getIp: (request, getDefaultIp) => request.header("cf-connecting-ip") ?? getDefaultIp(),
    allowMethodSpoofing: false,

    /**
     * Enabling async local storage will let you access HTTP context
     * from anywhere inside your application.
     */
    useAsyncLocalStorage: false,

    /**
     * Manage cookies configuration. The settings for the session id cookie are
     * defined inside the "config/session.ts" file.
     */
    cookie: {
        domain: "",
        path: "/",
        maxAge: "2h",
        httpOnly: true,
        secure: app.inProduction,
        sameSite: "lax",
    },
});
