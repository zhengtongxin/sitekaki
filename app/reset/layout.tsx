// Owner-app styles for this route (the root layout only loads app/base.css). Order matters: same as before.
import "../globals.css";
import "../site.css";
import "../status.css";
import OwnerTheme, { ownerViewport } from "../_owner/theme";

export const viewport = ownerViewport;

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <OwnerTheme />
      {children}
    </>
  );
}
