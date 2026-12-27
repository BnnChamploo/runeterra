import { X, Users, Columns2, ImageDown, ArrowRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

const OnboardingModal = ({ open, onClose, onTrySample, onStartBlank }) => {
  const { lang, setLang } = useLanguage();
  if (!open) return null;

  const isEn = lang === 'en';

  const steps = isEn
    ? [
        {
          icon: Users,
          title: '1. Cast & Script',
          desc: 'Pick from 173 Runeterra champions or create private characters. Write floor-by-floor and drag to reorder.',
        },
        {
          icon: Columns2,
          title: '2. Live Layout Preview',
          desc: 'Writing controls stay on the left while the authentic forum view updates live on the right at mobile or desktop widths.',
        },
        {
          icon: ImageDown,
          title: '3. Export Snapshots',
          desc: 'Generate HD PNG long screenshots or auto-paginated slices in either dark or light theme — no Photoshop needed.',
        },
      ]
    : [
        {
          icon: Users,
          title: '1. 选角与剧本编排',
          desc: '内置 173 位英雄，也可创建你的专属角色。按楼层连写对话，支持拖拽改序与引用。',
        },
        {
          icon: Columns2,
          title: '2. 实时排版预览',
          desc: '左侧专注剧本内容，右侧实时呈现手机 390px 或桌面论坛效果，写作与视觉彻底分离。',
        },
        {
          icon: ImageDown,
          title: '3. 一键导出长图',
          desc: '支持指定楼层区间、自动分页切图与深浅色独立导出，直接复制或下载高清 PNG。',
        },
      ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs">
      <div
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border theme-card flex flex-col overflow-hidden"
        style={{ maxHeight: '88dvh' }}
      >
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b theme-divider">
          <div>
            <h2 className="text-xl font-bold font-display theme-accent">
              {isEn ? 'Bandle Forest Story Studio' : '班德尔密林 · 叙事工坊'}
            </h2>
            <p className="text-xs theme-text-secondary mt-0.5">
              {isEn
                ? 'Separate storytelling from visual layout & image export'
                : '将故事创作与论坛排版、长图导出分离'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg p-0.5 theme-segmented">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                  isEn ? 'theme-btn-primary' : 'theme-text-secondary'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('zh')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                  !isEn ? 'theme-btn-primary' : 'theme-text-secondary'
                }`}
              >
                中文
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md theme-btn-ghost"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 grid sm:grid-cols-3 gap-3 sm:gap-4">
          {steps.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border theme-elevated p-4 space-y-2.5">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-[var(--bg-accent-soft)] theme-accent">
                <Icon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <h3 className="text-sm font-semibold theme-text-primary">{title}</h3>
              <p className="text-xs leading-relaxed theme-text-secondary">{desc}</p>
            </div>
          ))}
        </div>

        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-t theme-divider flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs theme-text-muted">
            {isEn
              ? 'No login required to try in Local Sandbox.'
              : '无需登录即可在本地沙盒直接试用。'}
          </span>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onStartBlank}
              className="flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium theme-btn-ghost"
            >
              {isEn ? 'Start Blank' : '新建空白帖'}
            </button>
            <button
              type="button"
              onClick={onTrySample}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold theme-btn-primary"
            >
              <span>{isEn ? 'Try Sample Thread' : '打开示例帖体验'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingModal;
