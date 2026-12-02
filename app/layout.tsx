import ShowroomSceneHost from '@/components/showroom/ShowroomSceneHost'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import localFont from 'next/font/local'
import Script from 'next/script'
import './globals.css'
import JsonLd from '@/components/seo/JsonLd'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import ProgressBar from '@/components/layout/ProgressBar'
import AppBottomSheet from '@/components/layout/AppBottomSheet'
import ScrollRestoration from '@/components/layout/ScrollRestoration'
import InstagramAppRedirect from '@/components/layout/InstagramAppRedirect'

const futura = localFont({
  src: '../public/FuturaCyrillicBook.woff2',
  display: 'swap',
  weight: '400',
  fallback: ['system-ui', 'arial', 'sans-serif'],
  preload: true,
})

const BASE_URL = 'https://www.meggfashion.in'

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  colorScheme: 'light',
}

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),

  title: {
    default: 'MEGG — Curated Fashion',
    template: '%s — MEGG',
  },
  description:
    'MEGG is India\'s #1 curated men\'s fashion platform. Shop handpicked T-shirts, shirts, jeans, shoes, jackets, hoodies, track pants, perfume & more from top brands. New arrivals daily. Free fashion discovery — quality over quantity.',

  keywords: [
    'MEGG', 'MEGG fashion', 'meggfashion', 'MEGG app', 'megg fashion India',
    'men fashion India', 'men clothing online India', 'buy men clothes online India',
    'men fashion online shopping India', 'best men fashion website India',
    'curated men fashion India', 'trending men fashion India',
    'men T-shirts online India', 'men shirts online India', 'men jeans online India',
    'men shoes online India', 'men jackets online India', 'men hoodies online India',
    'men track pants online India', 'men perfume online India', 'men body care India',
    'men sneakers India', 'men ethnic wear India', 'men innerwear online India',
    'affordable men fashion India', 'men fashion under 699', 'budget men clothing India',
    'new arrivals men fashion India', 'men outfit ideas India',
    'men streetwear India', 'men casual wear India', 'men office wear India',
    'men gym wear India', 'men party wear India',
    // Long-tail / curation-angle terms — where a curated discovery
    // platform can realistically outrank generic marketplaces.
    'curated fashion platform for men India', 'D2C men fashion brands India',
    'small brand men clothing India', 'independent fashion brands men India',
    'Myntra alternative for men fashion', 'Ajio alternative men clothing',
    'no clutter men fashion shopping', 'fashion discovery app India',
    'best app to discover men fashion India', 'unique men clothing brands India',
    'boutique men fashion India', 'handpicked streetwear India',
  ],

  authors: [{ name: 'MEGG', url: BASE_URL }],
  creator: 'MEGG',

  // Canonical + hreflang
  alternates: {
    canonical: BASE_URL,
    languages: { 'en-IN': BASE_URL, 'x-default': BASE_URL },
  },

  // Open Graph
  openGraph: {
    type: 'website',
    siteName: 'MEGG',
    url: BASE_URL,
    title: 'MEGG — Curated Men\'s Fashion India',
    description: 'Shop T-shirts, shirts, jeans, shoes, jackets, hoodies & more. Handpicked from top brands. New arrivals daily.',
    locale: 'en_IN',
  },

  // Twitter / X
  twitter: {
    card: 'summary_large_image',
    site: '@meggfashion',
    title: 'MEGG — Curated Men\'s Fashion India',
    description: 'Shop T-shirts, shirts, jeans, shoes, jackets, hoodies & more. Handpicked from top brands. New arrivals daily.',
  },

  // Robots
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
}

// ─── Layout ───────────────────────────────────────────────────────────────────

const GA_ID = 'G-P61VDHTVEG'

const orgSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'MEGG',
      alternateName: ['MEGG Fashion', 'meggfashion', 'Megg India'],
      url: BASE_URL,
      logo: {
        '@type': 'ImageObject',
        '@id': `${BASE_URL}/#logo`,
        url: `${BASE_URL}/logo.png`,
        contentUrl: `${BASE_URL}/logo.png`,
        caption: 'MEGG — Curated Men\'s Fashion India',
      },
      image: { '@id': `${BASE_URL}/#logo` },
      description: 'MEGG is India\'s curated men\'s fashion discovery platform. We handpick T-shirts, shirts, jeans, shoes, jackets, hoodies, track pants, perfume, body care and accessories from top brands. New arrivals daily. Free to use — we redirect you to the brand\'s website to complete your purchase.',
      foundingDate: '2023',
      areaServed: {
        '@type': 'Country',
        name: 'India',
      },
      knowsAbout: [
        'Men\'s fashion India',
        'Curated menswear',
        'Men\'s T-shirts',
        'Men\'s streetwear India',
        'Affordable men\'s clothing India',
        'Men\'s shoes India',
        'Men\'s ethnic wear India',
      ],
      sameAs: [
        'https://www.instagram.com/meghansh07',
      ],
      contactPoint: {
        '@type': 'ContactPoint',
        email: 'meggxfashion@gmail.com',
        contactType: 'customer service',
        areaServed: 'IN',
        availableLanguage: 'English',
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${BASE_URL}/#website`,
      url: BASE_URL,
      name: 'MEGG',
      alternateName: 'MEGG Fashion India',
      description: 'Shop curated men\'s fashion — T-shirts, shirts, jeans, shoes, jackets, hoodies, track pants, perfume & more from top brands. New arrivals daily.',
      publisher: { '@id': `${BASE_URL}/#organization` },
      inLanguage: 'en-IN',
      potentialAction: [
        {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${BASE_URL}/search?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      ],
    },
    {
      '@type': 'WebPage',
      '@id': `${BASE_URL}/#webpage`,
      url: BASE_URL,
      name: 'MEGG — Curated Men\'s Fashion India',
      isPartOf: { '@id': `${BASE_URL}/#website` },
      about: { '@id': `${BASE_URL}/#organization` },
      description: 'India\'s #1 curated men\'s fashion platform. Handpicked T-shirts, shirts, jeans, shoes, jackets & more from top brands.',
      inLanguage: 'en-IN',
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', 'h2', '.text-section'],
      },
    },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={futura.className}>
      <head>
        <meta name="geo.region" content="IN" />
        <meta name="geo.placename" content="India" />
        <link rel="icon" href="/logo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/logo.png" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="preconnect" href="https://edge.meggfashion.in" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://media.meggfashion.in" />
        <link rel="dns-prefetch" href="https://media.meggfashion.in" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://cloud.umami.is" />
        <JsonLd data={orgSchema} />
      </head>
      <body>
        <InstagramAppRedirect />
        <ProgressBar />
        <AppBottomSheet />
        <ScrollRestoration />
        <Header />
        <div id="page-wrapper" className="min-h-screen uppercase">{children}</div>
        <Footer />
        {/* the footwear showroom's 3D wall, kept ready across pages (laptops/desktops only) */}
        <ShowroomSceneHost />
        {/* GA — afterInteractive: injected after hydration, never blocks navigationStart */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
          strategy="afterInteractive"
        />
        <Script id="ga-init" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}',{send_page_view:true});`}
        </Script>
        {/* Umami — lazyOnload: runs during browser idle time */}
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id="37fe1a13-6bcf-448a-b7f6-fa147cd4080b"
          strategy="lazyOnload"
        />
      </body>
    </html>
  )
}
