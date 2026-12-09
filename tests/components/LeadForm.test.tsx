import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import LeadForm from "@/components/site/LeadForm";

const json = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

async function fill(user: ReturnType<typeof userEvent.setup>, name = "Ana", contact = "ana@example.com", message = "") {
  await user.type(screen.getByLabelText(/^Your name/), name);
  await user.type(screen.getByLabelText(/^Phone or email/), contact);
  if (message) await user.type(screen.getByLabelText("How can we help?"), message);
}

describe("LeadForm", () => {
  it("empty submit shows both errors and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    render(<LeadForm slug="shop" lang="en" />);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByText("Please enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Please enter an email or phone number so we can reply.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Your name/)).toHaveFocus();
    expect(screen.getByLabelText(/^Your name/)).toBeInvalid();
  });

  it("focuses the contact field when only the contact is invalid, and rejects a bad contact", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<LeadForm slug="shop" lang="en" />);
    await fill(user, "Ana", "not-a-contact");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByText(/Enter an email address or a phone number/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Phone or email/)).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the form, shows the confirmation, and 'send another' restores an empty form", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    render(<LeadForm slug="shop" lang="en" />);
    await fill(user, "Ana", "ana@example.com", "Hello");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    const done = await screen.findByRole("status");
    expect(done).toHaveTextContent("Your message has been sent.");
    expect(done).toHaveTextContent("ana@example.com");
    expect(done).toHaveFocus();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/sites/shop/leads");
    expect(JSON.parse(init.body)).toMatchObject({ name: "Ana", contact: "ana@example.com", message: "Hello", website: "", lang: "en" });

    await user.click(screen.getByRole("button", { name: "Send another message" }));
    expect(screen.getByLabelText(/^Your name/)).toHaveValue("");
    expect(screen.getByLabelText(/^Phone or email/)).toHaveValue("");
  });

  it("shows the busy message on 429 and keeps what was typed", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(429)));
    render(<LeadForm slug="shop" lang="en" />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many messages just now");
    expect(screen.getByLabelText(/^Your name/)).toHaveValue("Ana");
  });

  it("offers the WhatsApp fallback when sending fails", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(500)));
    render(<LeadForm slug="shop" lang="en" whatsapp="https://wa.me/6591234567" />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /WhatsApp|instead/i })).toHaveAttribute("href", "https://wa.me/6591234567");
  });

  it("the honeypot field is out of the tab order and hidden from assistive tech", () => {
    const { container } = render(<LeadForm slug="shop" lang="en" />);
    const hp = container.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(hp).toHaveAttribute("tabindex", "-1");
    expect(hp).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("textbox", { name: /website/i })).toBeNull();
  });

  it("a double submit sends only one request", async () => {
    const user = userEvent.setup();
    let release!: (r: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(new Promise<Response>((r) => (release = r)));
    vi.stubGlobal("fetch", fetchMock);
    render(<LeadForm slug="shop" lang="en" />);
    await fill(user);
    // Enter in a field submits the form twice in a row, before the first reply arrives.
    await user.type(screen.getByLabelText(/^Phone or email/), "{Enter}{Enter}");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    release(json(200));
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("inert mode does not submit", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<LeadForm slug="shop" lang="en" inert />);
    expect(screen.getByLabelText(/^Your name/)).toHaveAttribute("tabindex", "-1");
    screen.getByRole("button", { name: "Send message" }).click();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("draft mode validates, then shows the preview note and never calls the API", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<LeadForm slug="shop" lang="en" draft />);
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByText("Please enter your name.")).toBeInTheDocument();
    await fill(user, "Ana", "ana@example.com", "Hello");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("status")).toHaveTextContent("This is a preview. Enquiries are not sent.");
    expect(screen.queryByText("Your message has been sent.")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Back to the form" }));
    expect(screen.getByLabelText(/^Your name/)).toHaveValue("Ana");
  });

  it("draft mode shows the note in 中文", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn());
    render(<LeadForm slug="shop" lang="zh" draft />);
    await user.type(screen.getByLabelText(/^(姓名|您的姓名)/), "Ana");
    await user.type(screen.getByLabelText(/^(电话或电邮|电邮或电话)/), "ana@example.com");
    await user.click(screen.getByRole("button", { name: /发送/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("这是预览，咨询不会发送。");
  });
});
