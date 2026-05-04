import React from 'react';
import { UseFormRegisterReturn } from 'react-hook-form';
import { ITextarea } from '../../../../typings/dialog';
import LibIcon from '../../../../components/LibIcon';

interface Props { register: UseFormRegisterReturn; row: ITextarea; index: number; }

const TextareaField: React.FC<Props> = ({ register, row }) => (
  <div>
    <label className="ox-label">{row.label}{row.required && <span className="text-white/70 ml-1">*</span>}</label>
    {row.description && <p className="text-[12px] text-ox-text mb-1.5">{row.description}</p>}
    <div className="relative">
      {row.icon && <div className="absolute left-3 top-3 text-ox-dim"><LibIcon icon={row.icon} fixedWidth /></div>}
      <textarea {...register} defaultValue={row.default} placeholder={row.placeholder} disabled={row.disabled}
        rows={row.min || 3} minLength={row.minLength} maxLength={row.maxLength} className={`ox-input resize-y min-h-[72px] ${row.icon ? 'pl-9' : ''}`} />
    </div>
  </div>
);

export default TextareaField;
