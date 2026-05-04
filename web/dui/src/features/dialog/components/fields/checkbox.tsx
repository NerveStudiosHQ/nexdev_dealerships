import { ICheckbox } from '../../../../typings/dialog';
import { UseFormRegisterReturn } from 'react-hook-form';

interface Props { row: ICheckbox; index: number; register: UseFormRegisterReturn; }

const CheckboxField: React.FC<Props> = ({ register, row }) => (
  <label className="flex items-center gap-2.5 cursor-pointer group">
    <input {...register} type="checkbox" defaultChecked={row.checked} disabled={row.disabled} required={row.required} className="ox-checkbox" />
    <span className="text-[13px] font-medium text-ox-text group-hover:text-ox-bright transition-colors">{row.label}</span>
  </label>
);

export default CheckboxField;
