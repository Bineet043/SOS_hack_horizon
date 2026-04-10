import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RapidResponse SOS",
  description: "Emergency coordination platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body 
        className="antialiased bg-slate-900 text-slate-50 min-h-screen"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
