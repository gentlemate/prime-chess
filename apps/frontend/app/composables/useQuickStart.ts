export function useQuickStart() {
    return useState<boolean>("quick-start", () => false);
}
