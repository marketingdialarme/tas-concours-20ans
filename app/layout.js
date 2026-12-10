import './globals.css';

export const metadata = {
  title: 'Tirage au sort — Concours 20 ans Dialarme',
  description: 'Tirage au sort en direct des concours des 20 ans de Dialarme.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
