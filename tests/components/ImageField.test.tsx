import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ImageField from "@/components/builder/ImageField";

/** Minimal XMLHttpRequest stand-in: answers every upload with the given status and JSON body. */
function stubXhr(status: number, body: unknown) {
  const sent: { url: string; file: File | null }[] = [];
  class FakeXhr {
    status = 0;
    response: unknown = null;
    responseType = "";
    upload: { onprogress: ((e: unknown) => void) | null } = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private url = "";
    open(_m: string, url: string) { this.url = url; }
    send(fd: FormData) {
      sent.push({ url: this.url, file: fd.get("file") as File | null });
      queueMicrotask(() => { this.status = status; this.response = body; this.onload?.(); });
    }
  }
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
  return sent;
}

function setup(props: Partial<React.ComponentProps<typeof ImageField>> = {}) {
  const onChange = vi.fn();
  // The file input honours `accept` by default in user-event; the point here is what the component does with a file that gets through (drag and drop, browser quirks).
  const user = userEvent.setup({ applyAccept: false });
  const view = render(<ImageField slug="shop" id="img1" label="Photo" value="" uiLang="en" onChange={onChange} {...props} />);
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { user, onChange, input, ...view };
}

const svg = () => new File(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], "x.svg", { type: "image/svg+xml" });
const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "x.png", { type: "image/png" });

describe("ImageField", () => {
  it("rejects an SVG on the client without contacting the server", async () => {
    const sent = stubXhr(200, { url: "https://x/y.png" });
    const { user, input, onChange } = setup();
    await user.upload(input, svg());
    expect(await screen.findByRole("alert")).toHaveTextContent("not a photo we can use");
    expect(sent).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the server's error when it refuses an upload (415)", async () => {
    const sent = stubXhr(415, { error: "type" });
    const { user, input, onChange } = setup();
    await user.upload(input, png());
    expect(await screen.findByRole("alert")).toHaveTextContent("not a photo we can use");
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("/api/sites/shop/images");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Upload photo" })).toBeEnabled();
  });

  it("shows the storage-off message on 501 and opens the paste-a-link box", async () => {
    stubXhr(501, { error: "storage_off" });
    const { user, input, container } = setup();
    expect(container.querySelector("details.imgf-link")).not.toHaveAttribute("open");
    await user.upload(input, png());
    expect(await screen.findByRole("alert")).toHaveTextContent("Photo upload is not switched on for this site yet. Paste a link instead.");
    await waitFor(() => expect(container.querySelector("details.imgf-link")).toHaveAttribute("open"));
    expect(screen.getByLabelText(/Image link/)).toBeVisible();
  });

  it("a successful upload passes the returned URL to onChange and announces it", async () => {
    const url = "https://cdn.example.com/storage/v1/object/public/site-images/shop/0123456789abcdef.png";
    stubXhr(200, { url });
    const { user, input, onChange } = setup();
    await user.upload(input, png());
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(url));
    expect(screen.getByRole("status")).toHaveTextContent("Photo uploaded.");
  });

  it("an upload that answers with an unsafe URL is treated as failed", async () => {
    stubXhr(200, { url: "javascript:alert(1)" });
    const { user, input, onChange } = setup();
    await user.upload(input, png());
    expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("pasting a link calls onChange; an http link is flagged as invalid", async () => {
    const { user, onChange, rerender } = setup({ value: "http://example.com/a.png" });
    const field = screen.getByLabelText(/Image link/);
    expect(field).toBeInvalid();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.type(field, "x");
    expect(onChange).toHaveBeenCalledWith("http://example.com/a.pngx");
    rerender(<ImageField slug="shop" id="img1" label="Photo" value="https://example.com/a.png" uiLang="en" onChange={onChange} />);
    expect(screen.getByLabelText(/Image link/)).toBeValid();
    expect(screen.getByAltText("Current photo")).toHaveAttribute("src", "https://example.com/a.png");
  });

  it("remove clears the value and returns focus to the upload button", async () => {
    const { user, onChange } = setup({ value: "https://example.com/a.png" });
    await user.click(screen.getByRole("button", { name: "Remove photo: Photo" }));
    expect(onChange).toHaveBeenCalledWith("");
    expect(screen.getByRole("button", { name: "Replace photo" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Photo removed.");
  });
});
