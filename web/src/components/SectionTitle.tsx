interface Props {
  title: string;
  desc: string;
}

export default function SectionTitle({ title, desc }: Props) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-1.5 inline-block w-1.5 h-1.5 rounded-full bg-ox-bright shadow-[0_0_8px_rgb(var(--nex-accent-rgb)_/_0.55)]" />
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[16px] font-bold text-ox-bright leading-none tracking-tight">
            {title}
          </span>
          <span className="ox-divider flex-1 max-w-[40%]" />
        </div>
        <span className="text-[12px] font-medium text-ox-subtle leading-snug">{desc}</span>
      </div>
    </div>
  );
}
