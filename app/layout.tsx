import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PoliceApp",
  description: "Application de gestion pour la Police Nationale du Niger",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
