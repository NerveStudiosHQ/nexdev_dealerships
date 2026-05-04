import { IDateInput } from '../../../../typings/dialog';
import { Control, useController } from 'react-hook-form';
import { FormValues } from '../../InputDialog';
import LibIcon from '../../../../components/LibIcon';

interface Props { row: IDateInput; index: number; control: Control<FormValues>; }
const fmt = (ts: number | null) => { if (!ts) return ''; return new Date(ts).toISOString().split('T')[0]; };

const DateField: React.FC<Props> = ({ row, index, control }) => {
  const ctrl = useController({ name: `test.${index}.value`, control, rules: { required: row.required } });

  if (row.type === 'date-range') {
    const rv = ctrl.field.value || [null, null];
    return (
      <div>
        <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
        {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
        <div className="flex gap-2 items-center">
          <input type="date" value={fmt(rv[0])} onChange={(e) => ctrl.field.onChange([e.target.value ? new Date(e.target.value).getTime() : null, rv[1]])} disabled={row.disabled} className="ox-input flex-1" />
          <span className="text-ox-dim text-[11px]">to</span>
          <input type="date" value={fmt(rv[1])} onChange={(e) => ctrl.field.onChange([rv[0], e.target.value ? new Date(e.target.value).getTime() : null])} disabled={row.disabled} className="ox-input flex-1" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
      {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
      <div className="relative">
        {row.icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ox-dim"><LibIcon icon={row.icon} fixedWidth /></div>}
        <input type="date" value={fmt(ctrl.field.value)} onChange={(e) => ctrl.field.onChange(e.target.value ? new Date(e.target.value).getTime() : null)} disabled={row.disabled} className={`ox-input ${row.icon ? 'pl-9' : ''}`} />
      </div>
    </div>
  );
};

export default DateField;
