/* eslint-disable @typescript-eslint/no-explicit-any */

export interface GoogleLatLngLiteral {
  lat: number;
  lng: number;
}

declare global {
  interface Window {
    google?: {
      maps?: any;
    };
    gm_authFailure?: () => void;
  }
}

let loadPromise: Promise<any> | null = null;
let authFailed = false;
const authErrorMessage =
  "Google Maps API key was rejected (Billing, Referrer restriction, or quota limit). Enable Billing & Maps JavaScript API in Google Cloud Console.";
const authFailureListeners = new Set<(msg: string) => void>();

export function subscribeGoogleMapsAuthError(listener: (msg: string) => void): () => void {
  authFailureListeners.add(listener);
  if (authFailed) {
    listener(authErrorMessage);
  }
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function getGoogleMapsBrowserKey(): string {
  return String(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();
}

export function hasGoogleMapsBrowserKey(): boolean {
  return Boolean(getGoogleMapsBrowserKey()) && !authFailed;
}

/**
 * Load the Google Maps JS API once (with Places + Geometry libraries).
 * Returns `window.google.maps` or rejects with a clear error message.
 */
export function loadGoogleMaps(): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in the browser."));
  }

  if (window.google?.maps?.Map && window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }

  const key = getGoogleMapsBrowserKey();
  if (!key) {
    return Promise.reject(
      new Error(
        "Google Maps API key is not configured yet. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in frontend/.env.local."
      )
    );
  }

  if (authFailed) {
    return Promise.reject(new Error(authErrorMessage));
  }

  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    window.gm_authFailure = () => {
      authFailed = true;
      loadPromise = null;
      authFailureListeners.forEach((cb) => cb(authErrorMessage));
      reject(new Error(authErrorMessage));
    };

    const existing = document.getElementById("khanawal-gmaps-sdk") as HTMLScriptElement | null;
    if (existing) {
      const waitCheck = () => {
        if (window.google?.maps?.Map) {
          resolve(window.google.maps);
        } else if (authFailed) {
          reject(new Error("Google Maps authentication failed."));
        } else {
          setTimeout(waitCheck, 60);
        }
      };
      waitCheck();
      return;
    }

    const script = document.createElement("script");
    script.id = "khanawal-gmaps-sdk";
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      key
    )}&libraries=places,geometry&v=weekly&region=IN&language=en`;

    script.onload = () => {
      if (window.google?.maps?.Map) {
        resolve(window.google.maps);
      } else {
        loadPromise = null;
        reject(new Error("Google Maps SDK loaded without initializing google.maps.Map."));
      }
    };

    script.onerror = () => {
      loadPromise = null;
      reject(new Error("Could not load Google Maps SDK. Check your internet connection or API key."));
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}

export interface HtmlOverlayHandle {
  setPosition: (pos: GoogleLatLngLiteral) => void;
  setContent: (el: HTMLElement) => void;
  setZIndex: (z: number) => void;
  remove: () => void;
}

/**
 * Mount a rich custom DOM pill/beacon directly onto Google Maps via OverlayView
 * (works without requiring a Google Cloud Map ID).
 */
export function createHtmlMapOverlay(
  gmaps: any,
  map: any,
  initialPosition: GoogleLatLngLiteral,
  initialElement: HTMLElement,
  options: {
    zIndex?: number;
    centered?: boolean;
    onClick?: () => void;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
  } = {}
): HtmlOverlayHandle {
  let currentPos = initialPosition;
  let contentEl = initialElement;
  let zIdx = options.zIndex ?? 10;

  class CustomPinOverlay extends gmaps.OverlayView {
    private container: HTMLDivElement | null = null;

    onAdd() {
      const div = document.createElement("div");
      div.style.position = "absolute";
      div.style.zIndex = String(zIdx);
      div.style.transform = options.centered ? "translate(-50%, -50%)" : "translate(-50%, -100%)";
      div.style.cursor = options.onClick ? "pointer" : "default";
      div.appendChild(contentEl);

      if (options.onClick) {
        div.addEventListener("click", (ev) => {
          ev.stopPropagation();
          options.onClick?.();
        });
      }
      if (options.onMouseEnter) {
        div.addEventListener("mouseenter", () => options.onMouseEnter?.());
      }
      if (options.onMouseLeave) {
        div.addEventListener("mouseleave", () => options.onMouseLeave?.());
      }

      this.container = div;
      const panes = this.getPanes();
      panes?.overlayMouseTarget?.appendChild(div);
    }

    draw() {
      if (!this.container) return;
      const projection = this.getProjection();
      if (!projection) return;
      const point = projection.fromLatLngToDivPixel(new gmaps.LatLng(currentPos.lat, currentPos.lng));
      if (!point) return;
      this.container.style.left = `${point.x}px`;
      this.container.style.top = `${point.y}px`;
      this.container.style.zIndex = String(zIdx);
    }

    onRemove() {
      if (this.container && this.container.parentNode) {
        this.container.parentNode.removeChild(this.container);
      }
      this.container = null;
    }

    updateElement(nextEl: HTMLElement) {
      contentEl = nextEl;
      if (this.container) {
        this.container.innerHTML = "";
        this.container.appendChild(nextEl);
      }
    }

    refreshPosition() {
      this.draw();
    }
  }

  const overlay = new CustomPinOverlay();
  overlay.setMap(map);

  return {
    setPosition(pos: GoogleLatLngLiteral) {
      currentPos = pos;
      overlay.refreshPosition();
    },
    setContent(el: HTMLElement) {
      overlay.updateElement(el);
    },
    setZIndex(z: number) {
      zIdx = z;
      overlay.refreshPosition();
    },
    remove() {
      overlay.setMap(null);
    },
  };
}
