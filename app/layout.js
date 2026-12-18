import "./globals.css";

export const metadata = {
  title: "AYRVEN · NetSuite Integration",
  description: "Secure Framer to NetSuite integration control panel.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
