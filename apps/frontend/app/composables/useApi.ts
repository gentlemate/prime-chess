import type { UseFetchOptions } from "#app";

export function useApi<T>(path: MaybeRefOrGetter<string>, options: UseFetchOptions<T> = {}) {
    const { apiBaseUrl } = useRuntimeConfig().public;

    return useFetch<T>(() => toValue(path), { baseURL: apiBaseUrl, ...options } as object);
}
