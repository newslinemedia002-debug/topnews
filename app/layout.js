import "./globals.css";
import { SITE_DESCRIPTION, SITE_LANGUAGE, SITE_LOCALE, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Top News Kenya — Kenya News, Breaking News and Latest Updates",
    template: `%s | ${SITE_NAME}`
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: {
    canonical: "/",
    types: { "application/rss+xml": "/feed.xml" }
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1
    }
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: "Top News Kenya — Kenya News, Breaking News and Latest Updates",
    description: SITE_DESCRIPTION,
    url: "/",
    images: [{ url: "/og-default.png", alt: "Top News Kenya front page" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "Top News Kenya — Kenya News, Breaking News and Latest Updates",
    description: "Breaking news from Kenya, East Africa and the world: politics, business, sport and entertainment.",
    images: ["/og-default.png"]
  }
};

export const viewport = {
  themeColor: "#0F172A",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang={SITE_LANGUAGE}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
        />
      </head>
      <body className="bg-gray-100 text-slate-800 font-sans antialiased min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
