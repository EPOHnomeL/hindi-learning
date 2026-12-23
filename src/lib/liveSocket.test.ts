import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reviveSocketOnReturn } from "./liveSocket";

class FakeSocket extends EventTarget {
  onopen: unknown = null;
  onmessage: unknown = null;
  onerror: unknown = null;
  onclose: ((e: { code: number }) => void) | null = null;
  close = vi.fn();
}

class FakeClose extends Event {
  code: number;
  constructor(type: string, init: { code: number }) {
    super(type);
    this.code = init.code;
  }
}

function setup() {
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const page = Object.assign(new EventTarget(), { document, navigator: { onLine: true } });
  const online = vi.fn();
  page.addEventListener("online", online);
  const Live = reviveSocketOnReturn(FakeSocket as unknown as typeof WebSocket, page as unknown as Window);
  const socket = new Live("wss://x") as unknown as FakeSocket;
  const closed = vi.fn();
  socket.onclose = closed;
  const show = (visibilityState: string) => {
    document.visibilityState = visibilityState;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  return { socket, closed, online, show };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("CloseEvent", FakeClose);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("replaces a socket that went silent while the page was hidden, once", () => {
  const { socket, closed, online, show } = setup();
  show("hidden");
  vi.advanceTimersByTime(30_000);
  expect(closed).not.toHaveBeenCalled();
  show("visible");
  expect(socket.close).toHaveBeenCalledOnce();
  expect(closed).toHaveBeenCalledOnce();
  expect(closed.mock.calls[0]![0].code).toBe(1001);
  expect(online).toHaveBeenCalledOnce();
  show("visible");
  expect(closed).toHaveBeenCalledOnce();
});

it("keeps a socket that kept hearing from the server", () => {
  const { socket, closed, show } = setup();
  show("hidden");
  vi.advanceTimersByTime(15_000);
  socket.dispatchEvent(new Event("message"));
  vi.advanceTimersByTime(15_000);
  show("visible");
  expect(closed).not.toHaveBeenCalled();
});

it("stops watching a socket that closed by itself", () => {
  const { socket, closed, show } = setup();
  socket.dispatchEvent(new Event("close"));
  vi.advanceTimersByTime(60_000);
  show("visible");
  expect(closed).not.toHaveBeenCalled();
});
