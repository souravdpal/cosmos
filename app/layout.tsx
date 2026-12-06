import './globals.css'
import { Suspense } from "react";
import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";
import MainNavigation from "./components/main-navigation";
import NavigationProgress from "./components/navigation-progress";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Cosmos", template: "%s | Cosmos" },
  description: "Create tests, follow your progress, and study together.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:pb-0">
        <ThemeProvider>
          <Suspense fallback={null}><NavigationProgress /></Suspense>
          <ThemeToggle />
          <Suspense fallback={null}><MainNavigation /></Suspense>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
