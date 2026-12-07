export default function LoadingNotes() {
  return <section aria-busy="true" aria-live="polite"><h1>正在读取笔记…</h1><div className="skeleton-grid">{[1, 2, 3].map(item => <div className="skeleton" key={item} />)}</div></section>;
}
