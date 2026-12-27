export default defineNuxtRouteMiddleware((to) => {
    const store = useChessStore();

    if (!store.game || getGamePath(store.game) !== to.path) {
        return navigateTo("/");
    }
});
