import React, { useState, useRef, useEffect } from 'react';
import { ISelect } from '../../../../typings';
import { Control, useController } from 'react-hook-form';
import { FormValues } from '../../InputDialog';
import LibIcon from '../../../../components/LibIcon';

interface Props { row: ISelect; index: number; control: Control<FormValues>; }

const SelectField: React.FC<Props> = (props) => {
  const ctrl = useController({ name: `test.${props.index}.value`, control: props.control, rules: { required: props.row.required } });
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);

  const filtered = props.row.searchable ? props.row.options.filter((o) => (o.label || o.value).toLowerCase().includes(search.toLowerCase())) : props.row.options;
  const isMulti = props.row.type === 'multi-select';
  const selVals: string[] = isMulti ? (ctrl.field.value || []) : [];

  const toggle = (val: string) => {
    if (isMulti) { const c = [...selVals]; const i = c.indexOf(val); if (i >= 0) c.splice(i, 1); else if (!props.row.maxSelectedValues || c.length < props.row.maxSelectedValues) c.push(val); ctrl.field.onChange(c); }
    else { ctrl.field.onChange(val); setOpen(false); }
  };

  return (
    <div ref={ref} className="relative">
      <label className="ox-label">{props.row.label}{props.row.required && <span className="text-white/70 ml-1">*</span>}</label>
      {props.row.description && <p className="text-[12px] text-ox-text mb-1.5">{props.row.description}</p>}
      <button type="button" className="ox-input flex items-center justify-between text-left" onClick={() => !props.row.disabled && setOpen(!open)} disabled={props.row.disabled}>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {props.row.icon && <span className="text-ox-dim flex-shrink-0"><LibIcon icon={props.row.icon} fixedWidth /></span>}
          <span className={`truncate ${(isMulti ? selVals.length === 0 : !ctrl.field.value) ? 'text-ox-dim' : 'text-ox-bright'}`}>
            {isMulti ? selVals.length > 0 ? selVals.map((v) => props.row.options.find((o) => o.value === v)?.label || v).join(', ') : props.row.placeholder || 'Select...'
              : props.row.options.find((o) => o.value === ctrl.field.value)?.label || ctrl.field.value || props.row.placeholder || 'Select...'}
          </span>
        </div>
        <LibIcon icon="chevron-down" className={`text-ox-dim transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="ox-dropdown">
          {props.row.searchable && <div className="p-2 border-b border-[rgba(255,255,255,0.06)]"><input type="text" className="ox-input text-[12px]" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} autoFocus /></div>}
          <div className="max-h-[200px] overflow-y-auto">
            {filtered.map((o) => (
              <div key={o.value} className={`ox-option ${isMulti ? selVals.includes(o.value) ? 'selected' : '' : ctrl.field.value === o.value ? 'selected' : ''}`} onClick={() => toggle(o.value)}>
                {isMulti && <span className={`inline-block w-3.5 h-3.5 mr-2 align-middle rounded-[3px] border text-center leading-[14px] text-[9px] ${selVals.includes(o.value) ? 'bg-white border-white text-[#09090b]' : 'border-[rgba(255,255,255,0.12)]'}`}>{selVals.includes(o.value) ? '✓' : ''}</span>}
                {o.label || o.value}
              </div>
            ))}
          </div>
          {props.row.clearable && (ctrl.field.value || selVals.length > 0) && <div className="ox-option text-ox-dim border-t border-[rgba(255,255,255,0.06)] text-center" onClick={() => { ctrl.field.onChange(isMulti ? [] : null); setOpen(false); }}>Clear</div>}
        </div>
      )}
    </div>
  );
};

export default SelectField;
