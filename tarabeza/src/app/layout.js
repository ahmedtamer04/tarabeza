import { cookies } from 'next/headers';
import 'leaflet/dist/leaflet.css';
import './globals.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = {
  title: { default: 'Tarabeza · طربيزة — Restaurants, cafés & bars in Egypt', template: '%s · Tarabeza' },
  description: 'Discover and reserve restaurants, cafés, bars and lounges across Egypt — on the Nile, near the Pyramids, New Cairo, Zamalek, Maadi, the North Coast and more.',
  applicationName: 'Tarabeza',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0f5c63' };

export default async function RootLayout({ children }) {
  const jar = await cookies();
  const lang = jar.get('tz_lang')?.value === 'ar' ? 'ar' : 'en';
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body>
        <Providers initialLang={lang}>
          <Header />
          <main>{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
