export default defineNuxtRouteMiddleware(() => {
    const { account } = useAuth();

    if (account.value) return navigateTo("/");
});
