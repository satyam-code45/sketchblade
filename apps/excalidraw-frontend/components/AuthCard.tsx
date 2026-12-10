import Link from "next/link";
import Image from "next/image";
import ThemeToggle from "./ThemeToggle";
import HeroBackdrop from "./HeroBackdrop";
import Words from "./Words";

// The frame every account page shares: the wordmark, the form, nothing else.
export default function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="paper relative isolate min-h-screen bg-background">
      <HeroBackdrop />
      <header className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[17px] font-medium">
          <Image src="/logo.png" alt="" width={32} height={32} className="rounded-lg" />
          SketchBlade
        </Link>
        <ThemeToggle />
      </header>

      <main id="main" className="flex min-h-[calc(100vh-64px)] justify-center px-4 pb-16 pt-[12vh]">
        <div className="w-full max-w-[400px]">
          <h1 className="text-[28px] leading-tight">
            <Words text={title} onLoad />
          </h1>
          <p className="sb-rise mt-2 text-[15px] text-muted-foreground" style={{ animationDelay: "250ms" }}>
            {subtitle}
          </p>
          <div
            className="sb-rise mt-8 rounded-2xl border border-border bg-card p-6 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.18)] sm:p-8 dark:shadow-none"
            style={{ animationDelay: "350ms" }}
          >
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
