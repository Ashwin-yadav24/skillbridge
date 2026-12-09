import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { WebsiteGuideWidget } from "@/components/shared/website-guide-widget";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700", "800"],
});

const spaceMono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "SkillBridge AI — AI-Powered Career Guidance",
  description:
    "Upload your resume, discover skill gaps, find PMKVY training programs, and build a personalized career roadmap with AI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInForceRedirectUrl="/"
      signUpForceRedirectUrl="/?welcome=1"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/?welcome=1"
      afterSignOutUrl="/"
      appearance={{
        variables: {
          colorPrimary: "#0878F9",
          colorBackground: "#FFFCF5",
          borderRadius: "0.75rem",
          fontFamily: "var(--font-sans)",
        },
      }}
    >
      <html
        lang="en"
        suppressHydrationWarning
        className={`${plusJakarta.variable} ${spaceMono.variable} h-full antialiased`}
      >
        <head>
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var t=localStorage.getItem('sb-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`,
            }}
          />
        </head>
        <body className="min-h-full flex flex-col">
          <ThemeProvider>
            {children}
            <WebsiteGuideWidget />
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
