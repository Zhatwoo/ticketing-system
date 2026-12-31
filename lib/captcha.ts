// Cloudflare Turnstile. Most people never see it; a suspicious visit gets a box to tick.
type Turnstile = {
  render: (box: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
let script: Promise<Turnstile> | undefined;

function load() {
  script ??= new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    tag.onload = () => resolve((window as unknown as { turnstile: Turnstile }).turnstile);
    tag.onerror = () => {
      script = undefined;
      reject(new Error("Turnstile did not load"));
    };
    document.head.append(tag);
  });
  return script;
}

/** A single-use proof for one request. Undefined when no site key is set, or when the check could not run: the backend then says so. */
export async function captchaToken(): Promise<string | undefined> {
  if (!siteKey || !process.env.NEXT_PUBLIC_API_URL) return;
  const box = document.createElement("div");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Security check");
  box.className = "fixed inset-x-0 bottom-4 z-50 flex justify-center";
  let turnstile: Turnstile | undefined;
  let id: string | undefined;
  try {
    turnstile = await load();
    document.body.append(box);
    return await new Promise<string>((resolve, reject) => {
      const failed = () => reject(new Error("Turnstile failed"));
      id = turnstile!.render(box, {
        sitekey: siteKey,
        appearance: "interaction-only",
        callback: resolve,
        "error-callback": failed,
        "timeout-callback": failed,
        "unsupported-callback": failed,
      });
    });
  } catch {
    return;
  } finally {
    if (id) turnstile?.remove(id);
    box.remove();
  }
}
