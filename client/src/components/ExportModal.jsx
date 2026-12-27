import { useState, useMemo, useRef } from 'react';
import { domToBlob } from 'modern-screenshot';
import JSZip from 'jszip';
import { X, Download, Copy, Check, Archive, Loader2 } from 'lucide-react';
import ForumThreadRenderer from './ForumThreadRenderer';

async function waitForImages(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 4000);
      });
    })
  );
}

const ExportModal = ({ open, onClose, post, replies = [], lang = 'zh', initialTheme = 'dark' }) => {
  const isEn = lang === 'en';
  const [width, setWidth] = useState(390);
  const [exportTheme, setExportTheme] = useState(initialTheme);
  const [mode, setMode] = useState('single'); // 'single' | 'range' | 'paginate'
  const [sliceSize, setSliceSize] = useState(10);
  const [includeOp, setIncludeOp] = useState(true);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(Math.max(1, replies.length));
  const [scale, setScale] = useState(2);
  const [showStats, setShowStats] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  const stageRefs = useRef([]);

  const slices = useMemo(() => {
    const sorted = [...replies].sort((a, b) => Number(a.floor_number || 0) - Number(b.floor_number || 0));
    if (mode === 'single') {
      return [{ includeOP: includeOp, continuationHeader: false, replies: sorted, label: '' }];
    }
    if (mode === 'range') {
      const from = Math.max(1, Number(rangeStart) || 1);
      const to = Math.max(from, Number(rangeEnd) || from);
      const filtered = sorted.filter((r, i) => {
        const f = Number(r.floor_number ?? i + 1);
        return f >= from && f <= to;
      });
      return [{ includeOP: includeOp, continuationHeader: !includeOp, replies: filtered, label: `#${from}-${to}` }];
    }
    // paginate
    if (sorted.length === 0) {
      return [{ includeOP: includeOp, continuationHeader: false, replies: [], label: '1/1' }];
    }
    const perPage = Math.max(1, Number(sliceSize) || 10);
    const chunks = [];
    for (let i = 0; i < sorted.length; i += perPage) {
      chunks.push(sorted.slice(i, i + perPage));
    }
    return chunks.map((chunk, idx) => ({
      includeOP: idx === 0 && includeOp,
      continuationHeader: idx > 0 || !includeOp,
      replies: chunk,
      label: `${idx + 1}/${chunks.length}`,
    }));
  }, [replies, mode, sliceSize, includeOp, rangeStart, rangeEnd]);

  if (!open) return null;

  const safeFileBase = (post.title || 'bandle-story').replace(/[\\/:*?"<>|]/g, '_').slice(0, 42);

  const captureNode = async (node) => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await waitForImages(node);
    return domToBlob(node, {
      scale,
      backgroundColor: exportTheme === 'dark' ? '#0F0D0B' : '#FFFFFF',
      style: {
        margin: '0',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
      },
    });
  };

  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownload = async () => {
    setExporting(true);
    setStatus('');
    try {
      if (slices.length === 1) {
        const node = stageRefs.current[0];
        if (!node) return;
        const blob = await captureNode(node);
        triggerDownload(blob, `${safeFileBase}.png`);
        setStatus(isEn ? 'PNG downloaded' : 'PNG 已下载');
      } else {
        const zip = new JSZip();
        for (let i = 0; i < slices.length; i++) {
          setStatus(isEn ? `Rendering ${i + 1}/${slices.length}...` : `正在渲染 ${i + 1}/${slices.length}...`);
          const node = stageRefs.current[i];
          if (!node) continue;
          const blob = await captureNode(node);
          zip.file(`${safeFileBase}_${String(i + 1).padStart(2, '0')}.png`, blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        triggerDownload(zipBlob, `${safeFileBase}_slices.zip`);
        setStatus(isEn ? `Exported ${slices.length} slices (.zip)` : `已导出 ${slices.length} 张切片 (.zip)`);
      }
    } catch (err) {
      console.error('Export error:', err);
      setStatus(isEn ? 'Export failed — check image CORS' : '导出失败，请检查图片跨域权限');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSingleSlice = async (idx) => {
    setExporting(true);
    try {
      const node = stageRefs.current[idx];
      if (!node) return;
      const blob = await captureNode(node);
      triggerDownload(blob, `${safeFileBase}_${String(idx + 1).padStart(2, '0')}.png`);
    } catch (err) {
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const handleCopyClipboard = async () => {
    setExporting(true);
    setStatus('');
    try {
      const node = stageRefs.current[0];
      if (!node) return;
      const blob = await captureNode(node);
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setStatus(isEn ? 'Copied to clipboard' : '已复制到剪贴板');
        setTimeout(() => setCopied(false), 2000);
      } else {
        setStatus(isEn ? 'Clipboard API unavailable in this browser' : '当前浏览器不支持复制图片');
      }
    } catch (err) {
      console.error('Copy error:', err);
      setStatus(isEn ? 'Copy failed — try downloading PNG' : '复制失败，请改用下载');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border theme-card flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b theme-divider flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#C9AA71]">
            {isEn ? 'Snapshot Export' : '长图与快照导出'}
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md theme-btn-ghost">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col md:grid md:grid-cols-[300px_1fr] min-h-0 overflow-y-auto md:overflow-hidden">
          {/* Controls */}
          <div className="p-4 sm:p-5 border-b md:border-b-0 md:border-r theme-divider space-y-4 sm:space-y-5 md:overflow-y-auto shrink-0">
            {/* Width */}
            <div className="space-y-2">
              <div className="text-xs font-semibold theme-text-secondary">{isEn ? 'Canvas Width' : '画布宽度'}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { w: 390, label: '390px' },
                  { w: 430, label: '430px' },
                  { w: 768, label: '768px' },
                ].map((opt) => (
                  <button
                    key={opt.w}
                    type="button"
                    onClick={() => setWidth(opt.w)}
                    className={`py-1.5 rounded-md text-xs font-semibold ${
                      width === opt.w ? 'theme-btn-primary' : 'theme-btn-ghost'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Export Theme */}
            <div className="space-y-2">
              <div className="text-xs font-semibold theme-text-secondary">{isEn ? 'Export Theme' : '导出主题'}</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setExportTheme('dark')}
                  className={`py-1.5 rounded-md text-xs font-semibold ${
                    exportTheme === 'dark' ? 'theme-btn-primary' : 'theme-btn-ghost'
                  }`}
                >
                  {isEn ? 'Hextech Dark' : '黑金深色'}
                </button>
                <button
                  type="button"
                  onClick={() => setExportTheme('light-white')}
                  className={`py-1.5 rounded-md text-xs font-semibold ${
                    exportTheme === 'light-white' ? 'theme-btn-primary' : 'theme-btn-ghost'
                  }`}
                >
                  {isEn ? 'Platinum Light' : '白金浅色'}
                </button>
              </div>
            </div>

            {/* Slice Mode */}
            <div className="space-y-2">
              <div className="text-xs font-semibold theme-text-secondary">{isEn ? 'Layout Mode' : '切图模式'}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'single', label: isEn ? 'Full' : '整帖' },
                  { id: 'range', label: isEn ? 'Range' : '区间' },
                  { id: 'paginate', label: isEn ? 'Slices' : '分页' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`py-1.5 rounded-md text-xs font-semibold ${
                      mode === opt.id ? 'theme-btn-primary' : 'theme-btn-ghost'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {mode === 'range' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div data-tooltip={isEn ? 'Start floor number' : '起始楼层号'}>
                    <input
                      type="number"
                      min="1"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                      placeholder="# from"
                      className="w-full px-2.5 py-1.5 rounded-md text-xs theme-input"
                    />
                  </div>
                  <div data-tooltip={isEn ? 'End floor number' : '结束楼层号'}>
                    <input
                      type="number"
                      min="1"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                      placeholder="# to"
                      className="w-full px-2.5 py-1.5 rounded-md text-xs theme-input"
                    />
                  </div>
                </div>
              )}

              {mode === 'paginate' && (
                <div className="flex items-center gap-1.5 pt-1">
                  {[5, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSliceSize(n)}
                      className={`flex-1 py-1 rounded text-xs font-medium border ${
                        sliceSize === n
                          ? 'bg-[var(--bg-accent-soft)] theme-accent-strong border-[var(--border-strong)]'
                          : 'theme-border theme-text-secondary'
                      }`}
                    >
                      {n} {isEn ? 'floors' : '层/图'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scale & Toggles */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold theme-text-secondary">{isEn ? 'Resolution' : '清晰度'}</span>
                <div className="inline-flex gap-1">
                  {[2, 3].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold ${
                        scale === s ? 'theme-btn-primary' : 'theme-btn-ghost'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between text-xs theme-text-secondary cursor-pointer">
                <span>{isEn ? 'Include Opening Post' : '包含主楼'}</span>
                <input type="checkbox" checked={includeOp} onChange={(e) => setIncludeOp(e.target.checked)} />
              </label>

              <label className="flex items-center justify-between text-xs theme-text-secondary cursor-pointer">
                <span>{isEn ? 'Show Views & Bookmarks' : '显示浏览与收藏数'}</span>
                <input type="checkbox" checked={showStats} onChange={(e) => setShowStats(e.target.checked)} />
              </label>

              <label className="flex items-center justify-between text-xs theme-text-secondary cursor-pointer">
                <span>{isEn ? 'Footer Signature' : '底部极简角标'}</span>
                <input type="checkbox" checked={showWatermark} onChange={(e) => setShowWatermark(e.target.checked)} />
              </label>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-2 border-t theme-divider">
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold theme-btn-primary disabled:opacity-50"
              >
                {exporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : slices.length > 1 ? (
                  <Archive className="w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {slices.length > 1
                    ? isEn ? `Download All (${slices.length} .zip)` : `打包下载 ${slices.length} 张 (.zip)`
                    : isEn ? 'Download PNG' : '下载高清 PNG'}
                </span>
              </button>

              {slices.length === 1 && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleCopyClipboard}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium theme-btn-ghost disabled:opacity-50"
                >
                  {copied ? <Check className="w-4 h-4 theme-teal" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? (isEn ? 'Copied' : '已复制') : (isEn ? 'Copy Image' : '复制图片到剪贴板')}</span>
                </button>
              )}

              {status && <p className="text-xs text-center theme-teal">{status}</p>}
            </div>
          </div>

          {/* Preview Stage */}
          <div className="overflow-x-auto md:overflow-auto p-4 sm:p-7 bg-[var(--bg-canvas)]">
            <div className="w-fit mx-auto space-y-6">
              {slices.map((slice, idx) => (
                <div key={idx} className="flex flex-col items-center gap-2">
                  {slices.length > 1 && (
                    <div className="w-full flex items-center justify-between text-xs theme-text-muted px-1">
                      <span>
                        {isEn ? `Slice ${idx + 1} / ${slices.length}` : `切片 ${idx + 1} / ${slices.length}`}
                      </span>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => handleDownloadSingleSlice(idx)}
                        className="inline-flex items-center gap-1 theme-accent hover:underline"
                      >
                        <Download className="w-3 h-3" />
                        PNG
                      </button>
                    </div>
                  )}
                  <div
                    ref={(el) => { stageRefs.current[idx] = el; }}
                    style={{ width: `${width}px` }}
                  >
                    <ForumThreadRenderer
                      post={post}
                      replies={slice.replies}
                      lang={lang}
                      themeOverride={exportTheme}
                      includeOP={slice.includeOP}
                      continuationHeader={slice.continuationHeader}
                      sliceLabel={slice.label}
                      showStats={showStats}
                      showWatermark={showWatermark}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExportModal;
