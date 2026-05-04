import { INumber } from '../../../../typings/dialog';
import { Control, useController } from 'react-hook-form';
import { FormValues } from '../../InputDialog';
import LibIcon from '../../../../components/LibIcon';

interface Props { row: INumber; index: number; control: Control<FormValues>; }

const NumberField: React.FC<Props> = ({ row, index, control }) => {
  const ctrl = useController({ name: `test.${index}.value`, control, defaultValue: row.default, rules: { required: row.required, min: row.min, max: row.max } });
  return (
    <div>
      <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
      {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
      <div className="relative">
        {row.icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ox-dim"><LibIcon icon={row.icon} fixedWidth /></div>}
        <input type="number" value={ctrl.field.value ?? ''} name={ctrl.field.name} ref={ctrl.field.ref} onBlur={ctrl.field.onBlur}
          onChange={(e) => ctrl.field.onChange(e.target.value === '' ? null : Number(e.target.value))}
          min={row.min} max={row.max} step={row.step || (row.precision ? Math.pow(10, -row.precision) : undefined)} disabled={row.disabled} className={`ox-input ${row.icon ? 'pl-9' : ''}`} />
      </div>
    </div>
  );
};

export default NumberField;
