"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";

/** The phone widget is a standalone home-screen surface, so the site footer stays off that route. */
export default function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/widget") return null;
  return <Footer />;
}
