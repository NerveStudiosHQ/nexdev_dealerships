import { IColorInput } from '../../../../typings/dialog';
import { Control, useController } from 'react-hook-form';
import { FormValues } from '../../InputDialog';

interface Props { row: IColorInput; index: number; control: Control<FormValues>; }

const ColorField: React.FC<Props> = ({ row, index, control }) => {
  const ctrl = useController({ name: `test.${index}.value`, control, defaultValue: row.default || '#000000', rules: { required: row.required } });
  return (
    <div>
      <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
      {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-ox-sm overflow-hidden border border-[rgba(255,255,255,0.08)]">
          <input type="color" value={ctrl.field.value || '#000000'} onChange={(e) => ctrl.field.onChange(e.target.value)} disabled={row.disabled} className="w-full h-full cursor-pointer border-0 p-0" />
        </div>
        <input type="text" value={ctrl.field.value || ''} onChange={(e) => ctrl.field.onChange(e.target.value)} disabled={row.disabled} className="ox-input flex-1 font-mono text-[12px]" placeholder="#000000" />
      </div>
    </div>
  );
};

export default ColorField;
