import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrivacyControls } from "@/components/privacy-controls";
import { getDictionary } from "@/i18n/dictionaries";

describe("privacy controls", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  });
  it("renders English export scope and a deliberate deletion confirmation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 400 })));
    const copy = getDictionary("en").account; render(<PrivacyControls locale="en" copy={copy} />);
    expect(screen.getByRole("link", { name: copy.downloadData })).toHaveAttribute("href", "/api/account/export");
    fireEvent.click(screen.getByRole("button", { name: copy.openDeletion }));
    fireEvent.change(screen.getByLabelText(copy.confirmPassword), { target: { value: "WrongPassword123" } });
    fireEvent.click(screen.getByLabelText(copy.confirmDeletionCheck)); fireEvent.click(screen.getByRole("button", { name: copy.deleteFinal }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(copy.reauthenticationFailed));
  });
  it("renders natural Turkish privacy copy", () => {
    const copy = getDictionary("tr").account; render(<PrivacyControls locale="tr" copy={copy} />);
    expect(screen.getByRole("heading", { name: "Veri dışa aktarma" })).toBeVisible();
  });
});
