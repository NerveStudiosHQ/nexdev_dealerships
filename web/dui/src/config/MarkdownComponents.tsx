import { Components } from 'react-markdown';

const MarkdownComponents: Components = {
  h1: ({ node, ...props }) => <h1 className="text-[15px] font-semibold text-ox-bright" {...props} />,
  h2: ({ node, ...props }) => <h2 className="text-[14px] font-semibold text-ox-bright" {...props} />,
  h3: ({ node, ...props }) => <h3 className="text-[13px] font-semibold text-ox-text" {...props} />,
  p: ({ node, ...props }) => <p className="leading-relaxed" {...props} />,
  strong: ({ node, ...props }) => <strong className="font-semibold text-ox-bright" {...props} />,
  code: ({ node, ...props }) => <code className="font-mono text-[11px] px-1 py-0.5 rounded-[3px] bg-[rgba(255,255,255,0.05)] text-ox-text" {...props} />,
  img: ({ node, ...props }) => <img className="max-w-full max-h-full rounded-ox-sm" {...props} />,
};

export default MarkdownComponents;
