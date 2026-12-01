import type { Metadata } from "next"
import { Inter, Cormorant_Garamond, DM_Mono } from "next/font/google"
import { Providers } from "@/context/providers"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "700"],
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant",
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  variable: "--font-dm-mono",
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://prepwise-prod.vercel.app"),
  title: "Prepwise",
  description:
    "Prepwise - AI-powered interview preparation platform. Practice mock interviews, get real-time feedback, and ace your next interview.",
  icons: {
    icon: "/image/favicon.png",
  },
  openGraph: {
    title: "Prepwise",
    description:
      "Prepwise - AI-powered interview preparation platform. Practice mock interviews, get real-time feedback, and ace your next interview.",
    siteName: "Prepwise",
    type: "website",
    images: [
      {
        url: "/image/og.jpg",
        width: 704,
        height: 576,
        alt: "Prepwise",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Prepwise",
    description:
      "Prepwise - AI-powered interview preparation platform. Practice mock interviews, get real-time feedback, and ace your next interview.",
    images: ["/image/og.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} ${cormorant.variable} ${dmMono.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
