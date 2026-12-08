const T = { en: "Loading the editor…", zh: "正在加载编辑器…" };

/** CSS-only skeleton of the editor: top bar, palette, canvas, inspector. */
export default function Loading() {
  return (
    <div className="bld-skel" role="status" aria-live="polite">
      <span className="sr-only">{T.en} <span lang="zh-Hans">{T.zh}</span></span>
      <div className="bld-skel-top" aria-hidden="true">
        <i style={{ width: 90 }} /><i style={{ width: 160 }} />
        <i style={{ width: 80, marginLeft: "auto" }} /><i style={{ width: 90 }} />
      </div>
      <div className="bld-skel-left" aria-hidden="true">
        <i style={{ width: "60%" }} />
        {Array.from({ length: 7 }, (_, k) => <i key={k} className="tile" />)}
      </div>
      <div className="bld-skel-canvas" aria-hidden="true">
        <i className="blk-s tall" /><i className="blk-s" /><i className="blk-s" />
      </div>
      <div className="bld-skel-right" aria-hidden="true">
        <i style={{ width: "50%" }} /><i style={{ height: 36 }} /><i style={{ width: "70%" }} /><i style={{ height: 36 }} /><i style={{ height: 90 }} />
      </div>
    </div>
  );
}
