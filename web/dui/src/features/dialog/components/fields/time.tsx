import { Control, useController } from 'react-hook-form';
import { ITimeInput } from '../../../../typings/dialog';
import { FormValues } from '../../InputDialog';
import LibIcon from '../../../../components/LibIcon';

interface Props { row: ITimeInput; index: number; control: Control<FormValues>; }

const TimeField: React.FC<Props> = ({ row, index, control }) => {
  const ctrl = useController({ name: `test.${index}.value`, control, rules: { required: row.required } });
  const fmt = (ts: number | null) => { if (!ts) return ''; const d = new Date(ts); return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`; };

  return (
    <div>
      <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
      {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
      <div className="relative">
        {row.icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ox-dim"><LibIcon icon={row.icon} fixedWidth /></div>}
        <input type="time" value={fmt(ctrl.field.value)} onChange={(e) => { if (!e.target.value) { ctrl.field.onChange(null); return; } const [h, m] = e.target.value.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); ctrl.field.onChange(d.getTime()); }} disabled={row.disabled} className={`ox-input ${row.icon ? 'pl-9' : ''}`} />
      </div>
    </div>
  );
};

export default TimeField;
