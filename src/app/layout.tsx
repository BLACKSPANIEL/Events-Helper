import "./globals.css";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Region RP Helper Application Center",
  description: "Official application center for Region RP helpers",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className="min-h-screen bg-background surface text-primary-text">{children}</body>
    </html>
  );
}