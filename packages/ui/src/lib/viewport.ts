import type { Viewport } from "next";

const base = {
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  width: "device-width",
} satisfies Viewport;

const viewport: Viewport = {
  ...base,
  themeColor: [
    { color: "#ffffff", media: "(prefers-color-scheme: light)" },
    { color: "#0a0a0a", media: "(prefers-color-scheme: dark)" },
  ],
};

const lightViewport: Viewport = { ...base, themeColor: "#ffffff" };

export { lightViewport, viewport };
