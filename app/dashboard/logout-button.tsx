"use client";

import { useHydrated } from "@/app/use-hydrated";

export function LogoutButton() {
  const hydrated = useHydrated();

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <button onClick={handleLogout} disabled={!hydrated}>
      Log out
    </button>
  );
}
