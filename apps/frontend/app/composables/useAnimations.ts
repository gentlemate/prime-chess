import { gsap } from "gsap";

export function useAnimations(scope: Ref<HTMLElement | null>, setup: () => void | (() => void)): void {
    let media: gsap.MatchMedia | null = null;

    onMounted(() => {
        media = gsap.matchMedia(scope.value ?? undefined);
        media.add("(prefers-reduced-motion: no-preference)", setup);
    });

    onBeforeUnmount(() => {
        media?.revert();
    });
}
