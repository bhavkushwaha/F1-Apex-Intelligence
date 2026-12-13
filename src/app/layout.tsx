import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Nav } from "@/components/Nav";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-barlow" });
const barlowCondensed = Barlow_Condensed({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-barlow-condensed" });

export const metadata: Metadata = {
  title: { default: "Apex · F1 pit wall for fans", template: "%s · Apex" },
  description: "Replay every Formula 1 race with real car positions, compare telemetry, and dig through 75 years of results.",
  icons: { icon: "/icon.svg?v=red" },
};

export const viewport: Viewport = { themeColor: "#08080a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body>
        <Nav />
        <main className="mx-auto w-full max-w-[1680px] px-3 pb-16 pt-4 sm:px-5">{children}</main>
        <footer className="mx-auto max-w-[1680px] px-5 pb-10 text-xs text-mute">
          <a className="font-semibold text-ink-2 hover:text-accent" href="https://f1apex.bhavkushwaha.com">f1apex.bhavkushwaha.com</a>
          <span className="ml-3">An unofficial fan project, not associated with Formula 1 companies.</span>
        </footer>
      </body>
    </html>
  );
}
