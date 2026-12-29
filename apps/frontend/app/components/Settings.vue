<script setup lang="ts">
const {
    isSettingsOpen,
    resetSettings,
    getColors,
    getChessboardColor,
    setChessboardColor,
    arePremovesEnabled,
    togglePremoves,
    isPremoveGhostEnabled,
    togglePremoveGhost,
    isPieceAnimationEnabled,
    togglePieceAnimation,
    isAutoQueenEnabled,
    toggleAutoQueen,
    isChessboardSpinAutomatic,
    toggleChessboardSpin,
} = useSettings();

const toggles = computed(() => [
    { label: "Premoves", isEnabled: arePremovesEnabled(), toggle: togglePremoves },
    { label: "Show premove ghost piece", isEnabled: isPremoveGhostEnabled(), toggle: togglePremoveGhost },
    { label: "Animate pieces", isEnabled: isPieceAnimationEnabled(), toggle: togglePieceAnimation },
    { label: "Always promote to queen", isEnabled: isAutoQueenEnabled(), toggle: toggleAutoQueen },
    { label: "Flip board after each move", isEnabled: isChessboardSpinAutomatic(), toggle: toggleChessboardSpin },
]);
</script>

<template>
    <Drawer v-model:visible="isSettingsOpen" position="right" header="Settings" class="w-96! max-w-[92vw]">
        <div class="flex flex-col gap-7">
            <div class="flex flex-col gap-3">
                <span class="font-medium text-white">Board color</span>
                <div class="grid grid-cols-7 gap-2.5" role="group" aria-label="Board color">
                    <button
                        v-for="color in getColors()"
                        :key="color.name"
                        type="button"
                        class="focus-visible:outline-surface-0 aria-pressed:outline-primary-400 grid aspect-square cursor-pointer grid-cols-2 overflow-hidden rounded-lg outline-offset-2 focus-visible:outline-2 aria-pressed:outline-2"
                        :aria-label="color.name"
                        :aria-pressed="color.name === getChessboardColor().name"
                        v-tooltip.bottom="color.name"
                        @click="setChessboardColor(color)"
                    >
                        <span :class="color.light"></span>
                        <span :class="color.dark"></span>
                        <span :class="color.dark"></span>
                        <span :class="color.light"></span>
                    </button>
                </div>
            </div>

            <label v-for="toggle in toggles" :key="toggle.label" class="flex items-center justify-between gap-4">
                <span>{{ toggle.label }}</span>
                <ToggleSwitch :modelValue="toggle.isEnabled" @update:modelValue="toggle.toggle" />
            </label>

            <Button severity="secondary" variant="outlined" @click="resetSettings">Reset settings</Button>
        </div>
    </Drawer>
</template>
