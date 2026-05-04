interface Props {
  title: string;
  desc: string;
}

export default function SectionTitle({ title, desc }: Props) {
  return (
    <div className="flex items-start gap-3 pt-1">
      <span className="mt-2 inline-block w-2 h-2 rounded-full bg-ox-bright shadow-[0_0_10px_rgba(255,255,255,0.6)]" />
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[17px] font-bold text-ox-bright leading-none tracking-tight">
            {title}
          </span>
          <span className="ox-divider flex-1 max-w-[40%]" />
        </div>
        <span className="text-[13px] font-normal text-ox-subtle leading-snug">{desc}</span>
      </div>
    </div>
  );
}
