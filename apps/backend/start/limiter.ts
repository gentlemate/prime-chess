import limiter from "@adonisjs/limiter/services/main";

export const throttleLogin = limiter.define("login", () => limiter.allowRequests(20).every("1 minute"));
export const throttleRegister = limiter.define("register", () => limiter.allowRequests(20).every("1 hour"));
