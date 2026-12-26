import type { Metadata, Viewport } from "next";
import { Zilla_Slab } from "next/font/google";
import Offline from "@/components/Offline";
import "./globals.css";

const slab = Zilla_Slab({ subsets: ["latin"], weight: ["500", "700"], variable: "--slab" });

export const metadata: Metadata = {
  title: "Cribbage",
  description: "Two-player cribbage for when nobody packed the cards.",
  appleWebApp: { capable: true, title: "Cribbage", statusBarStyle: "black-translucent" },
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#263a56", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={slab.variable}>
      <body>
        {children}
        <Offline />
      </body>
    </html>
  );
}
