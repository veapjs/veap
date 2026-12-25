import { getCurrentSession } from "@veap/auth";
import { AuthProvider } from "@veap/auth/client";
import { getCurrentLocale, I18nProvider } from "@veap/intl/server";
import { Skeleton, ThemeProvider, Toaster } from "@veap/ui";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";
import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { getPlatformPublicSettings } from "@/lib/queries";
import { initializeSystem } from "@/lib/veap";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VeapStays — Airbnb Clone Built on Veap Ecosystem",
  description:
    "Full-stack multilingual vacation rental platform built with all 15 @veap framework packages and Next.js 16.",
};

function AppShellSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="border-b bg-background">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-9 w-36 rounded-xl" />
          <Skeleton className="hidden h-9 w-72 rounded-full md:block" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mx-auto h-14 max-w-3xl rounded-full" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="aspect-[4/3.1] rounded-2xl" />
          <Skeleton className="aspect-[4/3.1] rounded-2xl" />
          <Skeleton className="aspect-[4/3.1] rounded-2xl" />
          <Skeleton className="aspect-[4/3.1] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

async function DynamicVeapShell({ children }: { children: React.ReactNode }) {
  await connection();
  await initializeSystem();

  const [session, locale] = await Promise.all([
    getCurrentSession(),
    getCurrentLocale(),
  ]);
  const publicSettings = await getPlatformPublicSettings(locale);

  return (
    <I18nProvider>
      <AuthProvider
        initialSession={session}
        sessionEndpoint="/api/auth/me"
        routes={{
          signIn: "/auth/signin",
          signUp: "/auth/signup",
          forgotPassword: "/auth/signin",
          resetPassword: "/auth/signin",
          verifyEmail: "/auth/signin",
          afterLogin: "/",
          afterLogout: "/",
        }}
      >
        <div className="flex min-h-screen flex-col">
          <Navbar
            brandName={publicSettings.brandName}
            announcement={publicSettings.announcement}
            pluginPublicNav={publicSettings.pluginPublicNav}
          />
          <main className="flex-1">{children}</main>
          <Footer brandName={publicSettings.brandName} />
        </div>
      </AuthProvider>
    </I18nProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pl"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <Suspense fallback={<AppShellSkeleton />}>
            <DynamicVeapShell>{children}</DynamicVeapShell>
          </Suspense>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
