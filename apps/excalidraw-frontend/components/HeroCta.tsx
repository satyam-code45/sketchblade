"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "./ui/button";

export function HeroCta() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem("token"));
  }, []);

  return (
    <div className="flex flex-wrap gap-3">
      <Button size="lg" asChild>
        <Link href={isLoggedIn ? "/dashboard" : "/sign-up"}>{isLoggedIn ? "Open your rooms" : "Start a board"}</Link>
      </Button>
      <Button variant="outline" size="lg" asChild>
        <a href="#how-it-works">How it works</a>
      </Button>
    </div>
  );
}
