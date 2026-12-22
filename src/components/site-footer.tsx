import { BRAND } from "@/config/brand";
import type { Dictionary } from "@/i18n/dictionaries";
import { WordmarkX } from "./ui/wordmark";

export function SiteFooter({ dictionary }: { dictionary: Dictionary }) {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <p className="footer-brand"><WordmarkX size={22} /><span>{dictionary.footer.disclaimer}</span></p>
        <p className="footer-meta">© 2026 {BRAND.productName} · {dictionary.footer.phase}</p>
      </div>
    </footer>
  );
}
