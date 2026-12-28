import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SeaborneTerminalMap from "@/components/viz/SeaborneTerminalMap";

const gpu = vi.hoisted(() => ({
  start: vi.fn(), remove: vi.fn(), destroy: vi.fn(), create: vi.fn(), add: vi.fn(), resize: vi.fn(),
  listeners: new Map<string, (event?: unknown) => void>(),
  error: () => {},
}));

vi.mock("maplibre-gl", () => ({
  setWorkerUrl: vi.fn(),
  NavigationControl: class {},
  Map: class {
    constructor() { gpu.start(); }
    on(name: string, cb: () => void) { gpu.listeners.set(name, cb); }
    off(name: string) { gpu.listeners.delete(name); }
    resize = gpu.resize;
    addControl = gpu.add;
    remove = gpu.remove;
    setProjection() {}
  },
}));
vi.mock("@luma.gl/webgl", () => ({ webgl2Adapter: { create: gpu.create } }));
vi.mock("@deck.gl/mapbox", () => ({
  MapboxOverlay: class {
    constructor({ onError }: { onError: () => void }) { gpu.error = onError; }
    onRemove() {}
    setProps() {}
  },
}));
vi.mock("@deck.gl/layers", () => ({
  GeoJsonLayer: class {}, IconLayer: class {}, PathLayer: class {}, ScatterplotLayer: class {},
}));

let enter: (visible: boolean) => void;
let wide: boolean;
let resize: () => void;
let context: ReturnType<typeof vi.spyOn>;
const disconnected = vi.fn();

beforeEach(() => {
  wide = true;
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  vi.stubGlobal("matchMedia", () => ({
    get matches() { return wide; },
    addEventListener: (_: string, handler: () => void) => { resize = handler; },
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: (entries: {isIntersecting: boolean}[]) => void) {
      enter = visible => cb([{ isIntersecting: visible }]);
    }
    observe() {}
    disconnect = disconnected;
  });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  gpu.create.mockResolvedValue({ destroy: gpu.destroy });
});

afterEach(() => {
  cleanup();
  gpu.listeners.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  Reflect.deleteProperty(navigator, "connection");
});

describe("Maritime map isolation", () => {
  it("mounts a single responsive instance on the homepage", () => {
    const page = readFileSync("src/app/page.tsx", "utf8");
    expect(page.match(/<SeaborneTerminalMap\b/g)).toHaveLength(1);
  });
  it("leaves the page usable with no WebGL2", async () => {
    render(<><a href="/dashboard">Desk</a><SeaborneTerminalMap /></>);
    await waitFor(() => expect(context).toHaveBeenCalledWith("webgl2"));
    expect(screen.getByText(/WebGL2/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hormuz/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Desk" })).toBeTruthy();
    expect(gpu.start).not.toHaveBeenCalled();
    expect(gpu.create).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("defers until visible and desktop, then initialises once across resizes", async () => {
    context.mockReturnValue({ isContextLost: () => false, getExtension: () => null });
    const { unmount } = render(<SeaborneTerminalMap load="desktop" />);
    act(() => enter(false));
    expect(context).not.toHaveBeenCalled();
    wide = false;
    act(() => enter(true));
    expect(context).not.toHaveBeenCalled();
    wide = true;
    act(() => resize());
    await waitFor(() => expect(gpu.start).toHaveBeenCalledOnce());
    expect(disconnected).toHaveBeenCalledOnce();
    act(() => { wide = false; resize(); wide = true; resize(); });
    expect(gpu.add).toHaveBeenCalledTimes(2);
    expect(gpu.start).toHaveBeenCalledOnce();
    unmount();
    expect(gpu.destroy).toHaveBeenCalledOnce();
    expect(gpu.remove).toHaveBeenCalledOnce();
    expect(gpu.listeners.size).toEqual(0);
  });

  it.each(["mobile", "Save-Data"])("waits for a tap with %s", async (kind) => {
    wide = kind !== "mobile";
    Object.defineProperty(navigator, "connection", { configurable: true, value: {saveData: wide} });
    render(<SeaborneTerminalMap load="desktop" />);
    if (!wide) act(() => enter(true));
    expect(context).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open the tanker map" }));
    expect(screen.getByText(/WebGL2/)).toBeTruthy();
    expect(gpu.create).not.toHaveBeenCalled();
  });

  it("recovers after a blocked context and handles later context loss locally", async () => {
    context.mockImplementationOnce(() => { throw new Error("blocked"); });
    render(<SeaborneTerminalMap />);
    expect(screen.getByText(/WebGL2/)).toBeTruthy();
    context.mockReturnValue({ isContextLost: () => false, getExtension: () => null });
    fireEvent.click(screen.getByRole("button", {name: /Retry/}));
    await waitFor(() => expect(gpu.start).toHaveBeenCalledOnce());
    act(() => gpu.listeners.get("webglcontextlost")?.());
    expect(screen.getByText(/interactive map stopped/i)).toBeTruthy();
    expect(gpu.remove).toHaveBeenCalledOnce();
    expect(gpu.destroy).toHaveBeenCalledOnce();
  });

  it.each(["adapter", "constructor", "control", "overlay", "map error"])("contains %s failure", async (kind) => {
    const fail = () => { throw new Error("WebGL2 unavailable"); };
    context.mockReturnValue({ isContextLost: () => false, getExtension: () => null });
    if (kind === "adapter") gpu.create.mockRejectedValueOnce(new Error("device creation failed"));
    if (kind === "constructor") gpu.start.mockImplementationOnce(fail);
    if (kind === "control") gpu.add.mockImplementationOnce(fail);
    render(<SeaborneTerminalMap />);
    if (kind === "overlay" || kind === "map error") {
      await waitFor(() => expect(gpu.start).toHaveBeenCalledOnce());
      act(() => kind === "overlay" ? gpu.error() : gpu.listeners.get("error")?.({ error: new Error("bad style") }));
    }
    expect(await screen.findByRole("button", { name: /Retry/ })).toBeTruthy();
    expect(gpu.destroy).toHaveBeenCalledTimes(kind === "adapter" ? 0 : 1);
    expect(gpu.remove).toHaveBeenCalledTimes(["adapter", "constructor"].includes(kind) ? 0 : 1);
  });

  it("releases a device that resolves after unmount", async () => {
    context.mockReturnValue({ isContextLost: () => false, getExtension: () => null });
    let finish!: (value: unknown) => void;
    gpu.create.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { unmount } = render(<SeaborneTerminalMap />);
    await waitFor(() => expect(gpu.create).toHaveBeenCalledOnce());
    unmount();
    await act(async () => finish({ destroy: gpu.destroy }));
    expect(gpu.destroy).toHaveBeenCalledOnce();
    expect(gpu.start).not.toHaveBeenCalled();
  });
});
