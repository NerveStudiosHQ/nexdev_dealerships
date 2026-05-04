import { useNuiEvent } from '../../hooks/useNuiEvent';
import { toast, Toaster } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import React, { useState } from 'react';
import tinycolor from 'tinycolor2';
import type { NotificationProps } from '../../typings';
import MarkdownComponents from '../../config/MarkdownComponents';
import LibIcon from '../../components/LibIcon';

const RING_R = 15.1;
const RING_C = 2 * Math.PI * RING_R;

const enterAnim = (position: string): React.CSSProperties => {
  const base: React.CSSProperties = { animation: '0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards' };
  if (position.includes('bottom')) return { ...base, animationName: 'notif-slide-up' };
  if (position.includes('right')) return { ...base, animationName: 'notif-slide-left' };
  if (position.includes('left')) return { ...base, animationName: 'notif-slide-right' };
  return { ...base, animationName: 'notif-slide-down' };
};

const exitAnim = (position: string): React.CSSProperties => {
  const base: React.CSSProperties = { animation: '0.3s cubic-bezier(0.4, 0, 0.7, 0.2) forwards' };
  if (position.includes('right')) return { ...base, animationName: 'notif-exit-right' };
  if (position.includes('left')) return { ...base, animationName: 'notif-exit-left' };
  if (position === 'top-center') return { ...base, animationName: 'notif-exit-up' };
  return { ...base, animationName: 'notif-exit-down' };
};

const Notifications: React.FC = () => {
  const [toastKey, setToastKey] = useState(0);

  useNuiEvent<NotificationProps>('notify', (data) => {
    if (!data.title && !data.description) return;
    const toastId = data.id?.toString();
    const duration = data.duration || 3000;
    let iconColor: string;
    let position = data.position || 'top-right';
    data.showDuration = data.showDuration !== undefined ? data.showDuration : true;
    if (toastId) setToastKey((k) => k + 1);

    switch (position) { case 'top': position = 'top-center'; break; case 'bottom': position = 'bottom-center'; break; }

    if (!data.icon) {
      switch (data.type) {
        case 'error': data.icon = 'circle-xmark'; break;
        case 'success': data.icon = 'circle-check'; break;
        case 'warning': data.icon = 'circle-exclamation'; break;
        default: data.icon = 'circle-info'; break;
      }
    }

    if (!data.iconColor) {
      switch (data.type) {
        case 'error': iconColor = '#ef4444'; break;
        case 'success': iconColor = '#22c55e'; break;
        case 'warning': iconColor = '#eab308'; break;
        default: iconColor = '#a1a1aa'; break;
      }
    } else {
      iconColor = tinycolor(data.iconColor).toRgbString();
    }

    toast.custom(
      (t) => (
        <div
          className="w-[340px] bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-ox-lg overflow-hidden"
          style={{ ...(t.visible ? enterAnim(position) : exitAnim(position)), ...(data.style as React.CSSProperties) }}
        >
          <div className="flex items-start gap-3 p-3.5">
            {data.icon && (
              <div className="flex-shrink-0 mt-0.5" style={{ alignSelf: data.alignIcon === 'top' ? 'flex-start' : 'center' }}>
                {data.showDuration ? (
                  <div className="relative flex items-center justify-center w-9 h-9">
                    <svg width="36" height="36" viewBox="0 0 36 36" className="absolute -rotate-90">
                      <circle cx="18" cy="18" r={RING_R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1.5" />
                      <circle key={toastKey} cx="18" cy="18" r={RING_R} fill="none" stroke={iconColor} strokeWidth="1.5" strokeLinecap="round" strokeDasharray={RING_C} strokeDashoffset="0" style={{ animation: `duration-ring ${duration}ms linear forwards reverse` }} />
                    </svg>
                    <LibIcon icon={data.icon} fixedWidth color={iconColor} animation={data.iconAnimation} style={{ fontSize: 14 }} />
                  </div>
                ) : (
                  <div className="flex items-center justify-center w-8 h-8 rounded-full" style={{ background: `${iconColor}12` }}>
                    <LibIcon icon={data.icon} fixedWidth color={iconColor} animation={data.iconAnimation} style={{ fontSize: 13 }} />
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
              <span className="text-[13px] font-medium text-ox-bright leading-snug">
                {data.title || (data.type === 'error' ? 'Error' : data.type === 'success' ? 'Success' : data.type === 'warning' ? 'Warning' : 'Notification')}
              </span>
              {data.description && (
                <ReactMarkdown components={MarkdownComponents} className="text-[12px] text-ox-subtle leading-snug">
                  {data.description}
                </ReactMarkdown>
              )}
            </div>
          </div>
        </div>
      ),
      { id: toastId, duration, position }
    );
  });

  return <Toaster />;
};

export default Notifications;
