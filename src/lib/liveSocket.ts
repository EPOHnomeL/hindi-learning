// The Convex socket, able to tell that it died while the page was away (2026-12-23).
//
// A phone that sleeps or changes network drops the connection without telling the
// page: no `close` event ever fires. Convex notices only after 60 s of silence, and
// until then every new query waits on a dead socket, so a course opened just after
// coming back stayed on its skeleton. The server pings every 15 s (measured against
// production), so a socket silent for longer than that on return is replaced at once.
const SILENT_MS = 20_000;

export function reviveSocketOnReturn(Socket: typeof WebSocket, page: Window): typeof WebSocket {
  return class extends Socket {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      // Date.now, not performance.now: the latter can stop while a phone sleeps.
      let heard = Date.now();
      const hear = () => (heard = Date.now());
      this.addEventListener("open", hear);
      this.addEventListener("message", hear);

      const check = () => {
        if (page.document.visibilityState !== "visible" || Date.now() - heard < SILENT_MS) return;
        stop();
        // `close()` on a dead connection waits for a reply that never comes, so
        // report the close here, once, and ignore whatever the old socket says.
        const closed = this.onclose;
        this.onopen = this.onmessage = this.onerror = this.onclose = null;
        this.close();
        closed?.call(this, new CloseEvent("close", { code: 1001 }));
        // Convex now waits about a second before reconnecting, unless told the
        // network is back.
        if (page.navigator.onLine) page.dispatchEvent(new Event("online"));
      };
      const stop = () => {
        page.document.removeEventListener("visibilitychange", check);
        page.removeEventListener("pageshow", check);
      };
      page.document.addEventListener("visibilitychange", check);
      page.addEventListener("pageshow", check);
      this.addEventListener("close", stop);
    }
  };
}
