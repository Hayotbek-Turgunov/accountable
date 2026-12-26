// A stand-in for the device's light or dark setting, since jsdom has no matchMedia.
// Tests change it with setDeviceDark, and anything listening to it hears the change.
type Listener = (event: { matches: boolean }) => void;

let dark = false;
const listeners = new Set<Listener>();

export function setDeviceDark(value: boolean) {
  dark = value;
  for (const listener of [...listeners]) listener({ matches: value });
}

export function resetDevice() {
  dark = false;
  listeners.clear();
}

/** How many things are listening for the device to change. */
export function deviceListeners(): number {
  return listeners.size;
}

export function installMatchMedia() {
  window.matchMedia = (query: string) =>
    ({
      media: query,
      get matches() {
        return query.includes("prefers-color-scheme: dark") && dark;
      },
      onchange: null,
      addEventListener: (type: string, listener: Listener) => {
        if (type === "change") listeners.add(listener);
      },
      removeEventListener: (type: string, listener: Listener) => {
        if (type === "change") listeners.delete(listener);
      },
      addListener: (listener: Listener) => listeners.add(listener),
      removeListener: (listener: Listener) => listeners.delete(listener),
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}
