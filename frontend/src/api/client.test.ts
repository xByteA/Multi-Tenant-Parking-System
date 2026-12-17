// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("normalizes the gateway error envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: "SLOT_UNAVAILABLE", message: "Slot is occupied" },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(apiRequest("/operators/demo/reservations")).rejects.toMatchObject({
      code: "SLOT_UNAVAILABLE",
      message: "Slot is occupied",
    });
  });

  it("normalizes non-JSON HTTP errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("unavailable", {
        status: 503,
        statusText: "Service Unavailable",
      })),
    );

    await expect(apiRequest("/health")).rejects.toMatchObject({
      code: "HTTP_ERROR",
      message: "Service Unavailable",
    });
  });

  it("adds the saved bearer token to requests", async () => {
    localStorage.setItem("token", "session-token");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ user: {} }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/auth/me");

    const request = fetchMock.mock.calls[0];
    expect(new Headers(request?.[1]?.headers).get("Authorization"))
      .toBe("Bearer session-token");
  });
});
