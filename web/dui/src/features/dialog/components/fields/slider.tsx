import { ISlider } from '../../../../typings/dialog';
import { Control, useController } from 'react-hook-form';
import { FormValues } from '../../InputDialog';

interface Props { row: ISlider; index: number; control: Control<FormValues>; }

const SliderField: React.FC<Props> = ({ row, index, control }) => {
  const ctrl = useController({ name: `test.${index}.value`, control, defaultValue: row.default || row.min || 0 });
  const min = row.min || 0; const max = row.max || 100;
  const pct = ((ctrl.field.value - min) / (max - min)) * 100;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="ox-label mb-0">{row.label}</label>
        <span className="text-[13px] font-mono font-semibold text-ox-bright">{ctrl.field.value}</span>
      </div>
      <div className="relative">
        <div className="absolute top-1/2 left-0 right-0 h-[5px] -translate-y-1/2 rounded-full bg-[rgba(255,255,255,0.04)]">
          <div className="h-full rounded-full bg-white/60" style={{ width: `${pct}%` }} />
        </div>
        <input type="range" value={ctrl.field.value} name={ctrl.field.name} ref={ctrl.field.ref} onBlur={ctrl.field.onBlur}
          onChange={(e) => ctrl.field.onChange(Number(e.target.value))} min={min} max={max} step={row.step} disabled={row.disabled}
          className="ox-slider relative z-10" style={{ background: 'transparent' }} />
      </div>
      <div className="flex justify-between mt-1"><span className="text-[12px] text-ox-text">{min}</span><span className="text-[12px] text-ox-text">{max}</span></div>
    </div>
  );
};

export default SliderField;
