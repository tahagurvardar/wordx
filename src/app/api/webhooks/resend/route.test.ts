import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ verify: vi.fn(), record: vi.fn() }));
vi.mock("@/server/webhooks/resend", () => ({ verifyResendWebhook: mocks.verify, recordVerifiedResendEvent: mocks.record }));
import { POST } from "./route";

describe("Resend webhook route", () => {
  beforeEach(() => { mocks.verify.mockReset(); mocks.record.mockReset(); });

  it("rejects missing and invalid signatures without processing JSON", async () => {
    expect((await POST(new Request("http://localhost/api/webhooks/resend", { method: "POST", body: "{not-json" }))).status).toBe(400);
    mocks.verify.mockImplementation(() => { throw new Error("invalid"); });
    const response = await POST(new Request("http://localhost/api/webhooks/resend", { method: "POST", body: "raw-body", headers: { "svix-id": "evt-1", "svix-timestamp": "1", "svix-signature": "bad" } }));
    expect(response.status).toBe(400);
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it("passes the exact raw body to verification and accepts an idempotent result", async () => {
    const verified = { type: "email.delivered" };
    mocks.verify.mockReturnValue(verified); mocks.record.mockResolvedValue({ status: "accepted", recorded: false });
    const raw = '{"type":"email.delivered","spacing":  true}';
    const response = await POST(new Request("http://localhost/api/webhooks/resend", { method: "POST", body: raw, headers: { "svix-id": "evt-1", "svix-timestamp": "1", "svix-signature": "valid" } }));
    expect(response.status).toBe(200);
    expect(mocks.verify).toHaveBeenCalledWith(raw, { id: "evt-1", timestamp: "1", signature: "valid" });
    expect(mocks.record).toHaveBeenCalledWith("evt-1", verified);
  });

  it("rejects oversized payloads before signature verification", async () => {
    const response = await POST(new Request("http://localhost/api/webhooks/resend", {
      method: "POST",
      body: "x",
      headers: { "content-length": "262145", "svix-id": "evt-1", "svix-timestamp": "1", "svix-signature": "valid" },
    }));
    expect(response.status).toBe(413);
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});
