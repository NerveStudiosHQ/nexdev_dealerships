import React from 'react';
import { useNuiEvent } from '../../hooks/useNuiEvent';
import { useLocales } from '../../providers/LocaleProvider';
import { fetchNui } from '../../utils/fetchNui';
import type { InputProps } from '../../typings';
import { OptionValue } from '../../typings';
import InputField from './components/fields/input';
import CheckboxField from './components/fields/checkbox';
import SelectField from './components/fields/select';
import NumberField from './components/fields/number';
import SliderField from './components/fields/slider';
import { useFieldArray, useForm } from 'react-hook-form';
import ColorField from './components/fields/color';
import DateField from './components/fields/date';
import TextareaField from './components/fields/textarea';
import TimeField from './components/fields/time';
import dayjs from 'dayjs';
import { AnimatePresence, motion } from 'framer-motion';

export type FormValues = { test: { value: any }[] };

const InputDialog: React.FC = () => {
  const [fields, setFields] = React.useState<InputProps>({ heading: '', rows: [{ type: 'input', label: '' }] });
  const [visible, setVisible] = React.useState(false);
  const { locale } = useLocales();
  const form = useForm<{ test: { value: any }[] }>({});
  const fieldForm = useFieldArray({ control: form.control, name: 'test' });

  useNuiEvent<InputProps>('openDialog', (data) => {
    setFields(data); setVisible(true);
    data.rows.forEach((row, index) => {
      fieldForm.insert(index, { value: row.type !== 'checkbox' ? row.type === 'date' || row.type === 'date-range' || row.type === 'time' ? row.default === true ? new Date().getTime() : Array.isArray(row.default) ? row.default.map((d) => new Date(d).getTime()) : row.default && new Date(row.default).getTime() : row.default : row.checked } || { value: null });
      if (row.type === 'select' || row.type === 'multi-select') row.options = row.options.map((o) => (!o.label ? { ...o, label: o.value } : o)) as Array<OptionValue>;
    });
  });

  useNuiEvent('closeInputDialog', async () => await handleClose(true));

  const handleClose = async (dontPost?: boolean) => {
    setVisible(false); await new Promise((r) => setTimeout(r, 200)); form.reset(); fieldForm.remove();
    if (dontPost) return; fetchNui('inputData');
  };

  const onSubmit = form.handleSubmit(async (data) => {
    setVisible(false); const values: any[] = [];
    for (let i = 0; i < fields.rows.length; i++) { const row = fields.rows[i]; if ((row.type === 'date' || row.type === 'date-range') && row.returnString) { if (!data.test[i]) continue; data.test[i].value = dayjs(data.test[i].value).format(row.format || 'DD/MM/YYYY'); } }
    Object.values(data.test).forEach((obj: { value: any }) => values.push(obj.value));
    await new Promise((r) => setTimeout(r, 200)); form.reset(); fieldForm.remove(); fetchNui('inputData', values);
  });

  const sz = fields.options?.size === 'xs' ? 300 : fields.options?.size === 'lg' ? 440 : fields.options?.size === 'xl' ? 520 : 360;

  return (
    <AnimatePresence>
      {visible && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-0 z-40 bg-black/60" onClick={() => fields.options?.allowCancel !== false && handleClose()} />
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="w-full bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-ox-lg overflow-hidden" style={{ maxWidth: sz }}>
              <div className="px-4 pt-4 pb-2.5">
                <h2 className="text-center text-[14px] font-bold text-white">{fields.heading}</h2>
              </div>
              <div className="h-px bg-[rgba(255,255,255,0.06)]" />
              <form onSubmit={onSubmit}>
                <div className="flex flex-col gap-3 px-4 py-3 max-h-[50vh] overflow-y-auto">
                  {fieldForm.fields.map((item, index) => {
                    const row = fields.rows[index];
                    return (
                      <React.Fragment key={item.id}>
                        {row.type === 'input' && <InputField register={form.register(`test.${index}.value`, { required: row.required })} row={row} index={index} />}
                        {row.type === 'checkbox' && <CheckboxField register={form.register(`test.${index}.value`, { required: row.required })} row={row} index={index} />}
                        {(row.type === 'select' || row.type === 'multi-select') && <SelectField row={row} index={index} control={form.control} />}
                        {row.type === 'number' && <NumberField control={form.control} row={row} index={index} />}
                        {row.type === 'slider' && <SliderField control={form.control} row={row} index={index} />}
                        {row.type === 'color' && <ColorField control={form.control} row={row} index={index} />}
                        {row.type === 'time' && <TimeField control={form.control} row={row} index={index} />}
                        {row.type === 'date' || row.type === 'date-range' ? <DateField control={form.control} row={row} index={index} /> : null}
                        {row.type === 'textarea' && <TextareaField register={form.register(`test.${index}.value`, { required: row.required })} row={row} index={index} />}
                      </React.Fragment>
                    );
                  })}
                </div>
                <div className="h-px bg-[rgba(255,255,255,0.06)]" />
                <div className="flex justify-end gap-2 px-4 py-3">
                  <button type="button" className="ox-btn" onClick={() => handleClose()} disabled={fields.options?.allowCancel === false} style={{ opacity: fields.options?.allowCancel === false ? 0.3 : 1 }}>{locale.ui.cancel}</button>
                  <button type="submit" className="ox-btn-primary">{locale.ui.confirm}</button>
                </div>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default InputDialog;
