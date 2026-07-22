import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SecuritySessions } from "@/components/security-sessions";
import { getDictionary } from "@/i18n/dictionaries";

describe("security sessions", () => {
  it("revokes an owned non-current session without exposing tokens", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
    const copy = getDictionary("en").account;
    render(<SecuritySessions locale="en" copy={copy} initial={[
      { id: "current-id", current: true, createdAt: "2026-07-20T00:00:00Z", updatedAt: "2026-07-20T00:00:00Z", expiresAt: "2027-07-20T00:00:00Z", deviceSummary: "Chrome · Windows" },
      { id: "other-id", current: false, createdAt: "2026-07-21T00:00:00Z", updatedAt: "2026-07-21T00:00:00Z", expiresAt: "2027-07-21T00:00:00Z", deviceSummary: "Firefox · Linux" },
    ]} />);
    expect(document.body.textContent).not.toContain("session-token");
    fireEvent.click(screen.getByRole("button", { name: copy.revokeSession }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(copy.sessionRevoked));
    expect(screen.queryByText("Firefox · Linux")).not.toBeInTheDocument();
  });
});
