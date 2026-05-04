// Whether the page is rendered inside a browser (not the in-game CEF host).
export const isEnvBrowser = (): boolean => !(window as any).invokeNative;

export const noop = () => {};
