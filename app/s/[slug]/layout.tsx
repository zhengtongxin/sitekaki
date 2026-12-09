// Published sites load only their own stylesheet (on top of app/base.css from the root layout).
import "../../site.css";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
