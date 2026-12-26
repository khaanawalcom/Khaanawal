"use client";

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency?: string;
  title?: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (payload: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout requires a browser environment."));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Razorpay Checkout SDK.")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Razorpay Checkout. Please check your internet connection."));
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function openRazorpayCheckout(
  opts: RazorpayCheckoutOptions
): Promise<RazorpaySuccessPayload> {
  await loadRazorpayScript();
  const RazorpayCtor = window.Razorpay;
  if (!RazorpayCtor) {
    throw new Error("Razorpay Checkout SDK is unavailable.");
  }

  return new Promise<RazorpaySuccessPayload>((resolve, reject) => {
    let settled = false;

    const rzp = new RazorpayCtor({
      key: opts.keyId,
      amount: opts.amountPaise,
      currency: opts.currency || "INR",
      name: opts.title || "Khaanawal Onboarding",
      description: opts.description,
      order_id: opts.orderId,
      prefill: opts.prefill || {},
      notes: opts.notes || {},
      theme: { color: "#617947" },
      handler: (response: RazorpaySuccessPayload) => {
        if (settled) return;
        settled = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          reject(new Error("Payment was cancelled. Your vendor form was not submitted."));
        },
      },
    });

    rzp.on("payment.failed", (evt) => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          evt?.error?.description ||
            "Razorpay payment failed. Your vendor form was not submitted."
        )
      );
    });

    rzp.open();
  });
}
