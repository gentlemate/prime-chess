export const throttle = (callback: () => void, delay: number): (() => void) => {
    let timeout: NodeJS.Timeout | undefined;

    return () => {
        timeout ??= setTimeout(() => {
            timeout = undefined;
            callback();
        }, delay).unref();
    };
};
