import { Lang } from "@/lib/types";
import { ui } from "@/lib/ui";

/** Decorative mock of a generated site with the visitor chat. Pure markup, no images. */
export default function LandingPreview({ lang }: { lang: Lang }) {
  return (
    <div className="pv" aria-hidden="true">
      <div className="pv-bar">
        <i /> <b>{ui("pvName", lang)}</b>
      </div>
      <div className="pv-hero">
        <span>{ui("pvTag", lang)}</span>
        <em />
      </div>
      <div className="pv-rows">
        <p><i /><u /></p>
        <p><i /><u /></p>
      </div>
      <div className="pv-chat">
        <span className="q">{ui("pvQ", lang)}</span>
        <span className="a">{ui("pvA", lang)}</span>
      </div>
    </div>
  );
}
