// Hybrid Local Sandbox + Cloud Workspace helpers
import api from './api';
import { getBuiltinChampionList } from './avatar';

const SANDBOX_KEY = 'bandle_sandbox_v1';

// Bundled instant fallback showcase threads (used if offline or while Fly.io wakes up)
export const FALLBACK_SHOWCASE_POSTS = [
  {
    id: 'demo-en-1',
    is_showcase: true,
    is_fallback: true,
    lang: 'en',
    category: 'plaza_chat_daily',
    title: 'AITA for asking my new Zaunite neighbors not to drink glowing purple vials on our shared balcony?',
    content:
      '<p>Just closed on a corner flat in the Upper Promenade. Spent six months saving hex-bonds for the harbor view.</p>' +
      '<p>Last night the new tenants next door set up a bubbling brass kettle on the balcony rail and passed around vials of glowing magenta syrup. I politely asked if they could keep that inside because it was melting the paint off my geranium pots.</p>' +
      '<p>The tall one smiled and offered me a sip. The guy with the cane stayed quiet and glared at my ferns. My landlord says I should keep the peace. AITA?</p>',
    is_anonymous: true,
    display_username: 'Anonymous',
    display_en_name: '',
    display_avatar: '',
    display_rank: 'Iron',
    display_title: '',
    display_identity: '',
    region: 'Piltover',
    custom_time: '26-11-18 22:14',
    views: 4820,
    likes: 312,
    replies_count: 184,
    custom_replies_count: 184,
    is_pinned: true,
    images: [],
    replies: [
      {
        id: 'demo-en-1-r1',
        floor_number: 1,
        is_anonymous: false,
        display_username: '蔚',
        display_en_name: 'Vi',
        display_rank: "Piltover's Finest",
        display_title: 'Enforcer',
        display_identity: '',
        region: 'Piltover',
        custom_time: '26-11-18 22:19',
        likes: 94,
        content: "<p>Drop the building number. Asking for a friend who definitely doesn't carry giant hydraulic gauntlets.</p>",
      },
      {
        id: 'demo-en-1-r2',
        floor_number: 2,
        is_anonymous: false,
        display_username: '金克丝',
        display_en_name: 'Jinx',
        display_rank: 'Loose Cannon',
        display_title: '',
        display_identity: '',
        region: 'Zaun',
        custom_time: '26-11-18 22:22',
        likes: 158,
        parent_reply_id: 'demo-en-1-r1',
        parent_floor_number: 1,
        parent_username: 'Vi',
        parent_content: "<p>Drop the building number. Asking for a friend...</p>",
        content: '<p>OMG mind your own business, topside!! And @Vi stop trawling housing threads on shift.</p>',
      },
      {
        id: 'demo-en-1-r3',
        floor_number: 3,
        is_anonymous: false,
        display_username: '维克托',
        display_en_name: 'Viktor',
        display_rank: 'Machine Herald',
        display_title: '',
        display_identity: '',
        region: 'Zaun',
        custom_time: '26-11-18 22:40',
        likes: 205,
        content: '<p>@Jayce Go to sleep. Your geraniums are fine, OP. They were merely experiencing a minor evolution.</p>',
      },
    ],
  },
  {
    id: 'demo-en-2',
    is_showcase: true,
    is_fallback: true,
    lang: 'en',
    category: 'life_trade',
    title: '[Freljord Direct] 40 crates of Hearth-Home smoked elnuk sausage — slight frostbite, zero refunds if poros chewed the crate',
    content:
      '<p>Over-smoked the winter batch by forty crates because someone forgot to tell the clan scouts we already finished the feast.</p>' +
      '<p>Asking 120 silver stags per crate, pickup south of the Rakelstake ridge. Serious buyers only.</p>',
    is_anonymous: false,
    display_username: '泰达米尔',
    display_en_name: 'Tryndamere',
    display_avatar: '',
    display_rank: 'Barbarian King',
    display_title: '',
    display_identity: '',
    region: 'Freljord',
    custom_time: '26-11-20 09:05',
    views: 2940,
    likes: 176,
    replies_count: 81,
    custom_replies_count: 81,
    is_pinned: false,
    images: [],
    replies: [
      {
        id: 'demo-en-2-r1',
        floor_number: 1,
        is_anonymous: false,
        display_username: '艾希',
        display_en_name: 'Ashe',
        display_rank: 'Frost Archer',
        display_title: 'Warmother',
        display_identity: '',
        region: 'Freljord',
        custom_time: '26-11-20 09:11',
        likes: 142,
        content: '<p>Honey, we checked the cellar. There are only thirty-two crates left because you ate eight during the council meeting.</p>',
      },
      {
        id: 'demo-en-2-r2',
        floor_number: 2,
        is_anonymous: false,
        display_username: '布隆',
        display_en_name: 'Braum',
        display_rank: 'Heart of the Freljord',
        display_title: '',
        display_identity: '',
        region: 'Freljord',
        custom_time: '26-11-20 09:16',
        likes: 189,
        content: '<p>The poros send their compliments! They only chewed the corners. I will bring two sleds and extra goat milk to trade.</p>',
      },
    ],
  },
];

function readSandboxState() {
  try {
    const raw = localStorage.getItem(SANDBOX_KEY);
    if (!raw) return { posts: {}, characters: [] };
    const parsed = JSON.parse(raw);
    return {
      posts: parsed.posts && typeof parsed.posts === 'object' ? parsed.posts : {},
      characters: Array.isArray(parsed.characters) ? parsed.characters : [],
    };
  } catch {
    return { posts: {}, characters: [] };
  }
}

function writeSandboxState(state) {
  localStorage.setItem(SANDBOX_KEY, JSON.stringify(state));
}

export function getSandboxPostsList() {
  const state = readSandboxState();
  return Object.values(state.posts).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
}

export function getSandboxPost(id) {
  const state = readSandboxState();
  return state.posts[String(id)] || null;
}

export function saveSandboxPost(post, replies) {
  const state = readSandboxState();
  const id = String(post.id || `local_${Date.now()}`);
  const entry = {
    ...post,
    id,
    is_sandbox: true,
    replies: Array.isArray(replies) ? replies : [],
    updated_at: Date.now(),
  };
  state.posts[id] = entry;
  writeSandboxState(state);
  return entry;
}

export function deleteSandboxPost(id) {
  const state = readSandboxState();
  delete state.posts[String(id)];
  writeSandboxState(state);
}

export function getSandboxCharacters() {
  return readSandboxState().characters;
}

export function upsertSandboxCharacter(char) {
  const state = readSandboxState();
  const id = char.id || `local_char_${Date.now()}`;
  const normalized = {
    ...char,
    id,
    is_builtin: false,
    is_local: true,
    name: (char.name || char.username || '').trim(),
    username: (char.name || char.username || '').trim(),
  };
  const idx = state.characters.findIndex((c) => String(c.id) === String(id));
  if (idx >= 0) state.characters[idx] = normalized;
  else state.characters.unshift(normalized);
  writeSandboxState(state);
  return normalized;
}

export function deleteSandboxCharacter(id) {
  const state = readSandboxState();
  state.characters = state.characters.filter((c) => String(c.id) !== String(id));
  writeSandboxState(state);
}

export function getOfflineAllCharacters() {
  return [...getSandboxCharacters(), ...getBuiltinChampionList()];
}

export function exportStoryAsJson(post, replies) {
  const payload = {
    format: 'bandle-forest-story-v2',
    exported_at: new Date().toISOString(),
    post,
    replies,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (post.title || 'story').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  a.href = url;
  a.download = `${safeName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseImportedStoryJson(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || !parsed.post || !parsed.post.title) {
    throw new Error('Invalid Bandle Forest JSON file');
  }
  return {
    post: parsed.post,
    replies: Array.isArray(parsed.replies) ? parsed.replies : [],
  };
}

export async function syncLocalDraftsToCloud() {
  const drafts = getSandboxPostsList().filter((d) => String(d.id).startsWith('local_') || d.source_modified);
  let synced = 0;
  for (const draft of drafts) {
    await api.post('/posts', {
      title: draft.title,
      content: draft.content,
      category: draft.category || 'plaza_chat_daily',
      is_anonymous: draft.is_anonymous,
      custom_username: draft.is_anonymous ? '' : draft.display_username,
      custom_time: draft.custom_time || '',
      region: draft.region || '',
      user_title: draft.user_title || '',
      user_identity: draft.user_identity || '',
      user_rank: draft.user_rank || '',
      views: draft.views || 0,
      likes: draft.likes || 0,
      custom_replies_count: draft.custom_replies_count ?? null,
      is_pinned: draft.is_pinned || false,
      lang: draft.lang || 'zh',
      images: draft.images || [],
      replies: (draft.replies || []).map((r) => ({
        id: r.id,
        content: r.content,
        is_anonymous: r.is_anonymous,
        custom_username: r.is_anonymous ? '' : r.display_username,
        custom_time: r.custom_time || '',
        region: r.region || '',
        user_title: r.user_title || '',
        user_identity: r.user_identity || '',
        user_rank: r.user_rank || '',
        floor_number: r.floor_number,
        parent_reply_id: r.parent_reply_id || null,
        likes: r.likes || 0,
        images: r.images || [],
      })),
    });
    deleteSandboxPost(draft.id);
    synced += 1;
  }
  return synced;
}

export function compressImageFileToDataUrl(file, maxWidth = 1000, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}
