import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Toaster } from "@/components/toast";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: {
    default: "SISTEAM: Helpdesk for IT, HR and customer support",
    template: "%s | SISTEAM",
  },
  description:
    "SISTEAM brings IT, HR and customer support requests into one shared inbox, with a deadline and an owner on every ticket.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${archivo.variable} h-full antialiased`}
    >
      {/* Browser extensions (e.g. ColorZilla) add attributes to body before React loads. */}
      <body className="flex min-h-full flex-col font-sans" suppressHydrationWarning>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
