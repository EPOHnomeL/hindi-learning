import { beforeEach, describe, expect, it, vi } from "vitest";

// The SDK stand-in. `imported` flips when the module is actually loaded, which is
// the whole point of lighthouse ticket 08: posthog-js must not load until
// analytics starts.
const sdk = vi.hoisted(() => ({
  imported: false,
  init: vi.fn(),
  capture: vi.fn(),
  captureException: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(),
}));

vi.mock("posthog-js", () => {
  sdk.imported = true;
  return { default: sdk };
});
vi.mock("../../env.js", () => ({
  env: {
    NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: "phc_test",
    NEXT_PUBLIC_POSTHOG_HOST: "https://t.example",
  },
}));

async function freshClient() {
  vi.resetModules();
  sdk.imported = false;
  return import("./PostHogClient");
}

// Let the dynamic import and its .then settle.
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("PostHogClient", () => {
  beforeEach(() => vi.clearAllMocks());

  it("does not load posthog-js until analytics starts", async () => {
    const { posthog } = await freshClient();
    posthog.capture("early");
    await settle();
    expect(sdk.imported).toBe(false);
    expect(sdk.capture).not.toHaveBeenCalled();
  });

  it("delivers calls made while the SDK loads, once, after init", async () => {
    const { initializePostHog, isPostHogInitialized, posthog } = await freshClient();
    expect(initializePostHog()).toBe(true);
    expect(isPostHogInitialized()).toBe(true);
    posthog.capture("quiz_answered", { correct: true });
    posthog.identify("user_1");
    expect(sdk.capture).not.toHaveBeenCalled();

    await settle();

    expect(sdk.init).toHaveBeenCalledOnce();
    expect(sdk.capture).toHaveBeenCalledExactlyOnceWith("quiz_answered", { correct: true });
    expect(sdk.identify).toHaveBeenCalledExactlyOnceWith("user_1");
    expect(sdk.init.mock.invocationCallOrder[0]).toBeLessThan(
      sdk.capture.mock.invocationCallOrder[0]!,
    );
  });

  it("calls straight through once loaded", async () => {
    const { initializePostHog, posthog } = await freshClient();
    initializePostHog();
    await settle();
    const err = new Error("boom");
    posthog.captureException(err, { a: 1 });
    posthog.reset();
    expect(sdk.captureException).toHaveBeenCalledExactlyOnceWith(err, { a: 1 });
    expect(sdk.reset).toHaveBeenCalledOnce();
    expect(initializePostHog()).toBe(true);
    expect(sdk.init).toHaveBeenCalledOnce();
  });
});
