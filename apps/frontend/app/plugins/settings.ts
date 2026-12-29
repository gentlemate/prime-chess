import type { StoredSettings } from "~/types/UserSettings";

export default defineNuxtPlugin(() => {
    const { userSettings, getColors } = useSettings();
    const storedSettings = useCookie<StoredSettings | null>("settings", {
        default: () => null,
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
    });

    if (storedSettings.value) {
        const { chessboardColor, premoves, premoveGhost, pieceAnimation, autoQueen, chessboardSpin } =
            storedSettings.value;

        userSettings.value = {
            ...userSettings.value,
            chessboardColor:
                getColors().find((color) => color.name === chessboardColor) ?? userSettings.value.chessboardColor,
            premoves: premoves ?? userSettings.value.premoves,
            premoveGhost: premoveGhost ?? userSettings.value.premoveGhost,
            pieceAnimation: pieceAnimation ?? userSettings.value.pieceAnimation,
            autoQueen: autoQueen ?? userSettings.value.autoQueen,
            chessboardSpin: chessboardSpin ?? userSettings.value.chessboardSpin,
        };
    }

    if (import.meta.client) {
        watch(
            userSettings,
            ({ chessboardColor, premoves, premoveGhost, pieceAnimation, autoQueen, chessboardSpin }) => {
                storedSettings.value = {
                    chessboardColor: chessboardColor.name,
                    premoves,
                    premoveGhost,
                    pieceAnimation,
                    autoQueen,
                    chessboardSpin,
                };
            },
            { deep: true },
        );
    }
});
