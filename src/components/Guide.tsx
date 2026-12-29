import { useStore } from '../store';
import { Icon, type IconName } from './Icons';
import { Modal } from './ui';

const GUIDE_KEY = 'highland-run.guide-seen';

export const guideSeen = () => localStorage.getItem(GUIDE_KEY) === '1';
export const markGuideSeen = () => localStorage.setItem(GUIDE_KEY, '1');

/** Short "how it works": what each section is for and what to do there. */
export function Guide({ onClose }: { onClose: () => void }) {
  const { t } = useStore();
  const items: { icon: IconName; title: string; text: string }[] = [
    { icon: 'compass', title: t('guide.1.title'), text: t('guide.1.text') },
    { icon: 'route', title: t('guide.2.title'), text: t('guide.2.text') },
    { icon: 'quest', title: t('guide.3.title'), text: t('guide.3.text') },
    { icon: 'wallet', title: t('guide.4.title'), text: t('guide.4.text') },
    { icon: 'trophy', title: t('guide.5.title'), text: t('guide.5.text') },
  ];
  const close = () => {
    markGuideSeen();
    onClose();
  };
  return (
    <Modal title={t('guide.title')} onClose={close} wide>
      <ol className="guide">
        {items.map((it, i) => (
          <li key={i}>
            <span className="guide-icon">
              <Icon name={it.icon} size={22} />
            </span>
            <div>
              <h3>
                {i + 1}. {it.title}
              </h3>
              <p>{it.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="tip">
        <Icon name="undo" size={18} />
        <span>{t('guide.undo')}</span>
      </div>
      <div className="form-actions" style={{ marginTop: 14 }}>
        <button type="button" className="btn btn-primary" onClick={close}>
          {t('guide.ok')}
        </button>
      </div>
    </Modal>
  );
}
