const CustomCheckbox: React.FC<{ checked: boolean }> = ({ checked }) => (
  <div className={`w-[18px] h-[18px] rounded-[5px] flex items-center justify-center transition-all duration-150 ${checked ? 'bg-white border-white' : 'bg-transparent border-[rgba(255,255,255,0.15)]'} border`}>
    {checked && (
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
        <path d="M2.5 6L5 8.5L9.5 3.5" stroke="#09090b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </div>
);

export default CustomCheckbox;
