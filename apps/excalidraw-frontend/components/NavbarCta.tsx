"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "./ui/button";

export function NavbarCta() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem("token"));
  }, []);

  if (isLoggedIn) {
    return (
      <Button size="sm" asChild>
        <Link href="/dashboard">Your rooms</Link>
      </Button>
    );
  }

  return (
    <>
      <Link href="/sign-in" className="hidden whitespace-nowrap px-3 text-sm text-muted-foreground sm:inline transition-colors hover:text-foreground">
        Sign in
      </Link>
      <Button size="sm" asChild>
        <Link href="/sign-up">Start a board</Link>
      </Button>
    </>
  );
}
