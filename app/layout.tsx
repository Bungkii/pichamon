import type { Metadata, Viewport } from "next";
import { Charm, Great_Vibes, IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";

const ui = IBM_Plex_Sans_Thai({ subsets: ["thai", "latin"], weight: ["400", "500", "700"], variable: "--font-ui" });
const hand = Charm({ subsets: ["thai", "latin"], weight: ["400", "700"], variable: "--font-hand" }); // ลายมือในจดหมาย
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-script" });

export const metadata: Metadata = { title: "Happy New Year 2027", description: "สวัสดีจ้รา", openGraph: { title: "Happy New Year 2027", description: "สวัสดีจ้รา" } };
export const viewport: Viewport = { themeColor: "#050506", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="th" className={`${ui.variable} ${hand.variable} ${script.variable}`}><body>{children}</body></html>;
}
