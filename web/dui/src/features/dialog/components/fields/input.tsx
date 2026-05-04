import React from 'react';
import { IInput } from '../../../../typings/dialog';
import { UseFormRegisterReturn } from 'react-hook-form';
import LibIcon from '../../../../components/LibIcon';

interface Props { register: UseFormRegisterReturn; row: IInput; index: number; }

const InputField: React.FC<Props> = ({ register, row }) => (
  <div>
    <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
    {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
    <div className="relative">
      {row.icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ox-dim"><LibIcon icon={row.icon} fixedWidth /></div>}
      <input {...register} type={row.password ? 'password' : 'text'} defaultValue={row.default} placeholder={row.placeholder}
        minLength={row.min} maxLength={row.max} disabled={row.disabled} className={`ox-input ${row.icon ? 'pl-9' : ''}`} />
    </div>
  </div>
);

export default InputField;
