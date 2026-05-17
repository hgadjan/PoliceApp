"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function useGlobalShortcuts() {
  const router = useRouter();
  useEffect(() => {
    let lastG = 0;
    const h = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (isTyping) return;
      if (e.key === "g" || e.key === "G") { lastG = Date.now(); return; }
      if (Date.now() - lastG < 700) {
        if (e.key === "d") { e.preventDefault(); router.push("/dashboard"); lastG = 0; return; }
        if (e.key === "a") { e.preventDefault(); router.push("/agents"); lastG = 0; return; }
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        router.push("/agents/nouveau");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [router]);
}
