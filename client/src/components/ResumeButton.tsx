import { Download } from './Icons';

export const RESUME_URL = '/Aarush-Sharma-Resume.pdf';

interface ResumeButtonProps {
  className?: string;
  label?: string;
  /** Put the icon after the label (panel bars read label-left, icon-right). */
  iconAfter?: boolean;
  onDone?: () => void;
}

/** Static link to the pre-built résumé PDF (opens in native viewer on mobile). */
export function ResumeButton({
  className = 'btn btn-ghost',
  label = 'Download résumé',
  iconAfter = className.split(' ').includes('bar'),
  onDone,
}: ResumeButtonProps) {
  return (
    <a
      href={RESUME_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={onDone}
    >
      {!iconAfter && <Download size={16} />}
      <span>{label}</span>
      {iconAfter && <Download size={18} />}
    </a>
  );
}
