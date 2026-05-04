import { IconProp } from '@fortawesome/fontawesome-svg-core';
import LibIcon from '../../../../components/LibIcon';

interface Props { icon: IconProp; canClose?: boolean; iconSize: number; handleClick: () => void; }

const HeaderButton: React.FC<Props> = ({ icon, canClose, iconSize, handleClick }) => (
  <button
    className={`flex items-center justify-center w-[46px] h-[46px] transition-colors duration-150 ${canClose === false ? 'text-ox-dim cursor-not-allowed' : 'text-ox-muted hover:text-ox-bright hover:bg-[rgba(255,255,255,0.04)] cursor-pointer'}`}
    disabled={canClose === false}
    onClick={handleClick}
  >
    <LibIcon icon={icon} fontSize={iconSize} fixedWidth />
  </button>
);

export default HeaderButton;
