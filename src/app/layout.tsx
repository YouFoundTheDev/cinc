import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { CircuitClosedOverlay } from "@/components/circuit-closed";
import { CallPanelHost } from "@/components/call-panel";
import { DemoControls } from "@/components/demo-controls";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin", "latin-ext"] });
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin", "latin-ext"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "CINC — Electronic nu înseamnă urmărit",
  description:
    "Urmărirea în circuit închis a trimiterilor din medicina de familie, de la biletul de trimitere la scrisoarea medicală, cu agent vocal AI pentru pacienți (CINC). PH_27_CINC · Date sintetice.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro" className={`${bricolage.variable} ${plex.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}
        <CallPanelHost />
        <CircuitClosedOverlay />
        <DemoControls />
      </body>
    </html>
  );
}
