import { useMenu } from '@/store/MenuContext';
import { t } from '@/locale';

interface Props {
  title: string;
  subtitle: string;
}

export default function HeaderText({ title, subtitle }: Props) {
  const { vehicles, activeCategory } = useMenu();
  const inCategory = activeCategory
    ? vehicles.filter((v) => v.category === activeCategory).length
    : 0;

  return (
    <header className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[30px] leading-[1] font-bold tracking-tight text-ox-bright">
          {title}
        </h1>
        <p className="text-[14px] font-medium text-ox-text leading-snug max-w-[38ch]">
          {subtitle}
        </p>
      </div>

      {activeCategory && (
        <div className="flex items-center gap-2 pt-0.5">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-ox-bright" />
          <span className="text-[13px] font-semibold tracking-normal text-ox-bright">
            {activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1)}
          </span>
          <span className="text-[12px] font-mono font-medium text-ox-subtle">
            · {inCategory} {inCategory === 1 ? t('header.model_one') : t('header.model_many')}
          </span>
        </div>
      )}
    </header>
  );
}
