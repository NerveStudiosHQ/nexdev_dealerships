import React from 'react';

const Header: React.FC<{ title: string }> = ({ title }) => (
  <div className="flex items-center justify-center h-[54px] bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-t-ox-lg" style={{ width: 384 }}>
    <span className="text-[15px] font-semibold uppercase tracking-[0.15em] text-ox-bright">{title}</span>
  </div>
);

export default React.memo(Header);
