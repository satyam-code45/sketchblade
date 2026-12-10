import Link from "next/link";
import Image from "next/image";
import ThemeToggle from "./ThemeToggle";
import { NavbarCta } from "./NavbarCta";

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[17px] font-medium">
          <Image src="/logo.png" alt="" width={32} height={32} className="rounded-lg" />
          SketchBlade
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a href="#features" className="transition-colors hover:text-foreground">
            Features
          </a>
          <a href="#how-it-works" className="transition-colors hover:text-foreground">
            How it works
          </a>
        </nav>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <NavbarCta />
        </div>
      </div>
    </header>
  );
}
