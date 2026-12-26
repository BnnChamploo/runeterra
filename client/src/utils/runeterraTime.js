export const formatRuneterraTime = (dateString, customTime = null, lang = 'zh') => {
  const prefix = lang === 'en' ? 'VC ' : '瓦罗兰历 ';

  if (customTime) {
    const trimmed = String(customTime).trim();
    if (/^\d{2,4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(trimmed)) {
      const [datePart, timePart] = trimmed.split(' ');
      const [year, month, day] = datePart.split('-');
      const formattedYear = parseInt(year, 10) < 10 ? year.padStart(2, '0') : year;
      return `${prefix}${formattedYear}-${month}-${day} ${timePart}`;
    }
    if (trimmed.includes('瓦罗兰历') || trimmed.includes('瓦罗兰纪元') || trimmed.includes('VC ') || trimmed.includes('AN')) {
      return trimmed;
    }
    return `${prefix}${trimmed}`;
  }

  const date = dateString ? new Date(dateString) : new Date();
  const baseYear = 2000;
  const runeterraYear = Math.max(1, date.getFullYear() - baseYear + 1);
  const formattedYear = runeterraYear < 10 ? String(runeterraYear).padStart(2, '0') : String(runeterraYear);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');

  return `${prefix}${formattedYear}-${month}-${day} ${hour}:${minute}`;
};

export const RANK_NAMES = {
  1: '坚韧黑铁',
  2: '英勇黄铜',
  3: '不屈白银',
  4: '荣耀黄金',
  5: '华贵铂金',
  6: '流光翡翠',
  7: '璀璨钻石',
  8: '超凡大师',
  9: '傲世宗师',
  10: '最强王者',
};
