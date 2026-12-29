import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/press-start-2p/latin.css"; import "@fontsource/vt323/latin.css"; import "@fontsource/jetbrains-mono/latin-400.css"; import "@fontsource/jetbrains-mono/latin-700.css";
import "@/styles/main.scss";
export const metadata: Metadata = { title: "SQL Battle", description: "A two-player fantasy duel fought with SQL." };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
