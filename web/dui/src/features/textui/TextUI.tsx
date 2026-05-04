import React from 'react';
import { useNuiEvent } from '../../hooks/useNuiEvent';
import ReactMarkdown from 'react-markdown';
import ScaleFade from '../../transitions/ScaleFade';
import remarkGfm from 'remark-gfm';
import type { TextUiPosition, TextUiProps } from '../../typings';
import MarkdownComponents from '../../config/MarkdownComponents';
import LibIcon from '../../components/LibIcon';

const posClasses: Record<TextUiPosition, string> = {
  'right-center': 'items-center justify-end',
  'left-center': 'items-center justify-start',
  'top-center': 'items-start justify-center',
  'bottom-center': 'items-end justify-center',
};

const TextUI: React.FC = () => {
  const [data, setData] = React.useState<TextUiProps>({ text: '', position: 'right-center' });
  const [visible, setVisible] = React.useState(false);

  useNuiEvent<TextUiProps>('textUi', (d) => {
    if (!d.position) d.position = 'right-center';
    setData(d);
    setVisible(true);
  });

  useNuiEvent('textUiHide', () => setVisible(false));

  return (
    <div className={`absolute inset-0 flex ${posClasses[data.position || 'right-center']} pointer-events-none`}>
      <ScaleFade visible={visible}>
        <div className="m-4 px-4 py-3 bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-ox pointer-events-auto" style={data.style}>
          <div className="flex items-center gap-3">
            {data.icon && (
              <LibIcon icon={data.icon} fixedWidth size="lg" animation={data.iconAnimation}
                style={{ color: data.iconColor || '#fafafa', alignSelf: data.alignIcon === 'top' ? 'flex-start' : 'center' }} />
            )}
            <div className="text-[13px] text-ox-text font-sans">
              <ReactMarkdown components={MarkdownComponents} remarkPlugins={[remarkGfm]}>{data.text}</ReactMarkdown>
            </div>
          </div>
        </div>
      </ScaleFade>
    </div>
  );
};

export default TextUI;
