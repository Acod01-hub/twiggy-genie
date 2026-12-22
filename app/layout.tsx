export const metadata = { title: "Twiggy Genie" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body style={{ fontFamily: "system-ui", maxWidth: 900, margin: "auto", padding: 16 }}>{children}</body></html>;
}
