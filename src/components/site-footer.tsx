import { BRAND } from "@/config/brand";
import type { Dictionary } from "@/i18n/dictionaries";

export function SiteFooter({ dictionary }: { dictionary: Dictionary }) {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <p>{dictionary.footer.disclaimer}</p>
        <p className="footer-meta">© 2026 {BRAND.productName} · {dictionary.footer.phase}</p>
      </div>
    </footer>
  );
}
