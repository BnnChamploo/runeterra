// Static bilingual board, region, and rank metadata (zero emojis)

export const CATEGORIES = {
  plaza: {
    name: '瓦罗兰广场',
    enName: 'Valoran Plaza',
    desc: '聊天/灌水/日常讨论',
    enDesc: 'Daily banter, announcements, and open discussion',
    icon: 'landmark',
    parent: null,
    subcategories: ['plaza_chat_daily', 'plaza_summoner_academic', 'plaza_news', 'plaza_activity'],
  },
  plaza_chat_daily: { name: '聊天灌水', enName: 'General Chat', parent: 'plaza' },
  plaza_summoner_academic: { name: '学徒交流', enName: 'Apprentices', parent: 'plaza' },
  plaza_news: { name: '出大事了·公告板', enName: 'Notice Board', parent: 'plaza' },
  plaza_activity: { name: '活动', enName: 'Events', parent: 'plaza' },
  gossip: {
    name: '八卦娱乐',
    enName: 'Gossip & Drama',
    desc: '娱乐八卦专区',
    enDesc: 'Rumors, idols, and Runeterra tea',
    icon: 'flame',
    parent: null,
    subcategories: ['gossip_fan', 'gossip_star', 'gossip_chat', 'gossip_bomb', 'gossip_melon'],
  },
  gossip_fan: { name: '约德尔大饭堂', enName: 'Yordle Canteen', parent: 'gossip' },
  gossip_star: { name: '偶像明星', enName: 'Idols & Stage', parent: 'gossip' },
  gossip_chat: { name: '818', enName: 'Deep Dive', parent: 'gossip' },
  gossip_bomb: { name: '爆破雷区', enName: 'Hot Takes', parent: 'gossip' },
  gossip_melon: { name: '吃瓜码头', enName: 'Rumor Pier', parent: 'gossip' },
  emotion: {
    name: '情感专区',
    enName: 'Hearts & Tales',
    desc: '情感交流',
    enDesc: 'Confessions, advice, and relationships',
    icon: 'moon',
    parent: null,
    subcategories: ['emotion_tree', 'emotion_love', 'emotion_consult', 'emotion_match'],
  },
  emotion_tree: { name: '蘑菇树洞', enName: 'Mushroom Hollow', parent: 'emotion' },
  emotion_love: { name: '恋爱分享', enName: 'Love Stories', parent: 'emotion' },
  emotion_consult: { name: '情感咨询', enName: 'Advice Column', parent: 'emotion' },
  emotion_match: { name: '相亲角', enName: 'Matchmaking', parent: 'emotion' },
  life: {
    name: '生活市集',
    enName: 'Market & Life',
    desc: '功能性板块',
    enDesc: 'Trades, LFG, housing, and help',
    icon: 'store',
    parent: null,
    subcategories: ['life_trade', 'life_team', 'life_rental', 'life_help'],
  },
  life_trade: { name: '二手交易', enName: 'Marketplace', parent: 'life' },
  life_team: { name: '招募队友', enName: 'Looking for Party', parent: 'life' },
  life_rental: { name: '租赁', enName: 'Rentals', parent: 'life' },
  life_help: { name: '求助', enName: 'Help Desk', parent: 'life' },
};

export const MAIN_BOARD_KEYS = ['plaza', 'gossip', 'emotion', 'life'];

export const REGIONS = [
  { cn: '以绪塔尔', en: 'Ixtal' },
  { cn: '德玛西亚', en: 'Demacia' },
  { cn: '诺克萨斯', en: 'Noxus' },
  { cn: '艾欧尼亚', en: 'Ionia' },
  { cn: '皮尔特沃夫', en: 'Piltover' },
  { cn: '祖安', en: 'Zaun' },
  { cn: '弗雷尔卓德', en: 'Freljord' },
  { cn: '班德尔城', en: 'Bandle City' },
  { cn: '暗影岛', en: 'Shadow Isles' },
  { cn: '巨神峰', en: 'Targon' },
  { cn: '恕瑞玛', en: 'Shurima' },
  { cn: '比尔吉沃特', en: 'Bilgewater' },
  { cn: '虚空', en: 'The Void' },
];

export const RANK_OPTIONS = [
  { cn: '坚韧黑铁', en: 'Iron' },
  { cn: '英勇黄铜', en: 'Bronze' },
  { cn: '不屈白银', en: 'Silver' },
  { cn: '荣耀黄金', en: 'Gold' },
  { cn: '华贵铂金', en: 'Platinum' },
  { cn: '流光翡翠', en: 'Emerald' },
  { cn: '璀璨钻石', en: 'Diamond' },
  { cn: '超凡大师', en: 'Master' },
  { cn: '傲世宗师', en: 'Grandmaster' },
  { cn: '最强王者', en: 'Challenger' },
];

export function getMainCategory(category) {
  if (!category) return 'plaza';
  if (category.startsWith('plaza')) return 'plaza';
  if (category.startsWith('gossip')) return 'gossip';
  if (category.startsWith('emotion')) return 'emotion';
  if (category.startsWith('life')) return 'life';
  return 'plaza';
}

export function getCategoryLabel(category, lang = 'zh') {
  const meta = CATEGORIES[category];
  if (!meta) return category || '';
  return lang === 'en' ? meta.enName : meta.name;
}

export function getCategoryBadgeStyle(category) {
  const main = getMainCategory(category);
  return {
    backgroundColor: `var(--badge-${main}-bg)`,
    color: `var(--badge-${main}-fg)`,
    border: `1px solid var(--badge-${main}-border)`,
  };
}

export function getRegionLabel(region, lang = 'zh') {
  if (!region) return '';
  const match = REGIONS.find((r) => r.cn === region || r.en.toLowerCase() === region.toLowerCase());
  if (!match) return region;
  return lang === 'en' ? match.en : match.cn;
}

export function formatSpeakerName(name, enName, lang = 'zh', isAnon = false) {
  if (isAnon || name === '匿名用户' || name === 'Anonymous') {
    return lang === 'en' ? 'Anonymous' : '匿名用户';
  }
  if (lang === 'en' && enName) return enName;
  return name || (lang === 'en' ? 'Anonymous' : '匿名用户');
}
