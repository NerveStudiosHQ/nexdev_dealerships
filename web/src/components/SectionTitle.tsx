interface Props {
  title: string;
  desc: string;
}

/**
 * Section heading used inside panel bodies. The accent rail + trailing rule
 * give the block a visible start and end so stacked sections never blur into
 * one another.
 */
export default function SectionTitle({ title, desc }: Props) {
  return (
    <div className="ox-rail flex flex-col gap-1 min-w-0">
      <div className="flex items-center gap-3">
        <span className="text-[16px] font-bold text-ox-bright leading-tight whitespace-nowrap">
          {title}
        </span>
        <span className="ox-divider-soft flex-1" />
      </div>
      <span className="text-[12.5px] font-medium text-ox-dim leading-snug">{desc}</span>
    </div>
  );
}
