export interface JumpItem {
  id: string;
  label: string;
}

/** Compact in-page section strip. Sticks under the terminal chrome. */
export default function SectionJumpBar({ items }: { items: JumpItem[] }) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="On this page"
      className="section-jump no-print sticky z-30 border-b border-border-hairline bg-canvas/95 backdrop-blur"
    >
      <ul className="container-site flex gap-1 overflow-x-auto py-1.5">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="inline-flex whitespace-nowrap rounded px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-secondary hover:bg-surface-2 hover:text-brass focus:outline-none focus:ring-2 focus:ring-brass"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
