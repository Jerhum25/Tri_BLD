import "./globals.css";

export const metadata = {
  title: "Tournées",
  description: "Trouver le numéro de tournée par ville et voie",
};

export const viewport = { themeColor: "#ffcc00", viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body className="bg-fond text-slate-900 antialiased">{children}</body>
    </html>
  );
}
