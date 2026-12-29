const MIDTRANS_SANDBOX_SNAP_URL =
    "https://app.sandbox.midtrans.com/snap/snap.js";
const MIDTRANS_PRODUCTION_SNAP_URL = "https://app.midtrans.com/snap/snap.js";

/**
 * Returns the Midtrans Snap.js URL based on NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION.
 * Defaults to Sandbox when unset so local development works safely out of the box.
 */
export function getMidtransSnapUrl(): string {
    return process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true"
        ? MIDTRANS_PRODUCTION_SNAP_URL
        : MIDTRANS_SANDBOX_SNAP_URL;
}

/**
 * Ensures the Midtrans Snap.js script is injected once into the document.
 */
export function loadMidtransSnapScript(): void {
    if (typeof document === "undefined") return;

    const snapUrl = getMidtransSnapUrl();
    const existingScript = document.querySelector(`script[src="${snapUrl}"]`);
    if (existingScript) return;

    const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || "";
    const script = document.createElement("script");
    script.src = snapUrl;
    script.setAttribute("data-client-key", clientKey);
    script.async = true;
    document.body.appendChild(script);
}
