import type { StoredSettings } from "~/types/UserSettings";

export default defineNuxtPlugin(() => {
    const { userSettings, getColors } = useSettings();
    const storedSettings = useCookie<StoredSettings | null>("settings", {
        default: () => null,
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
    });

    if (storedSettings.value) {
        const { chessboardColor, chessboardSpin, pieceAnimation } = storedSettings.value;

        userSettings.value = {
            ...userSettings.value,
            chessboardColor:
                getColors().find((color) => color.name === chessboardColor) ?? userSettings.value.chessboardColor,
            chessboardSpin: chessboardSpin ?? userSettings.value.chessboardSpin,
            pieceAnimation: pieceAnimation ?? userSettings.value.pieceAnimation,
        };
    }

    if (import.meta.client) {
        watch(
            userSettings,
            ({ chessboardColor, chessboardSpin, pieceAnimation }) => {
                storedSettings.value = {
                    chessboardColor: chessboardColor.name,
                    chessboardSpin,
                    pieceAnimation,
                };
            },
            { deep: true },
        );
    }
});
