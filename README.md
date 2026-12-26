# Bandle Forest (班德尔密林)

Live app: https://bnnchamploo.github.io/runeterra/

Bandle Forest is a browser storytelling studio that separates structured narrative writing from visual layout and image export. Built for gaming-community creators crafting forum-style fiction set in Runeterra, it lets writers author character dialogue floor-by-floor while the application handles authentic BBS rendering and high-resolution PNG snapshot export — replacing manual staging in Photoshop.

## Key Features

- **Split-View Authoring Studio**: Write structured dialogue scripts on the left (board selector, collapsible metadata, drag-and-drop floor reordering, inline quotes, and a persistent quick-reply composer) while previewing live mobile (`390px` / `430px`) or desktop forum layouts on the right. Includes a pure Reader mode and responsive mobile tabs (`Script | Preview | Export`).
- **Local-First Sandbox + Cloud Sync**: Open any showcase thread or create a new story in the browser without signing in; drafts and custom characters persist locally with `.json` import/export. Sign in to sync isolated multi-creator workspaces across desktop and mobile.
- **Decoupled Cast & Creator Accounts**: Separates human creator accounts from fictional forum speakers. Includes 165+ built-in Runeterra champions alongside private custom characters per creator (no cross-user name collisions). Supports GitHub/Google OAuth 2.0 (profile and avatar only — no email scope requested or stored) and bcrypt-hashed password authentication.
- **Snapshot & Paginated Image Export**: Client-side PNG export powered by `modern-screenshot` and `JSZip` with width presets (`390px` / `430px` / `768px`), independent Hextech Dark or Piltover Light export themes, custom floor ranges, automatic paginated slicing with continuation headers, `2x`/`3x` scaling, `.zip` bundling, and clipboard copy.
- **Bilingual UI & Dual Themes**: Instant `EN / 中文` interface switch (defaults automatically based on browser locale) paired with Hextech Dark and Piltover Parchment themes using linear SVG icons throughout.

## Tech Stack

- **Frontend (`client/`)**: React 18, Vite, Tailwind CSS, React Router, `@dnd-kit`, `lucide-react`, `modern-screenshot`, `JSZip`
- **Backend (`server/`)**: Node.js, Express, SQLite (`sqlite3` with built-in `node:sqlite` fallback for local dev), JWT, `bcryptjs`, Multer, native OAuth 2.0

## Repository Structure

```text
runeterra/
├── client/
│   ├── public/          # Static champion avatars, SPA 404 handler, favicon
│   └── src/
│       ├── components/  # Navbar, CastDrawer, ExportModal, RichEditor, SpeakerSelect, ForumThreadRenderer
│       ├── contexts/    # ThemeContext, LanguageContext
│       ├── pages/       # Home, ThreadStudio, Login, Register, AuthCallback, AccountSettings
│       └── utils/       # api, avatar, constants, runeterraTime, studioStore
└── server/
    ├── index.js         # Express API, migrations, OAuth & password auth, scoped CRUD
    ├── meta.js          # Bilingual board, region, and rank metadata
    ├── heroes.js        # Built-in champion list
    ├── showcaseSeed.js  # Seeded English Runeterra showcase threads
    └── sqliteCompat.js  # Cross-platform SQLite adapter
```

## Local Development

```bash
# Backend (http://localhost:3001)
cd server
npm install
npm start

# Frontend (http://localhost:3000)
cd client
npm install
npm run dev
```

## Environment Variables (`server/`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port (default `3001`) |
| `JWT_SECRET` | Yes (prod) | Secret key for signing 7-day creator JWTs |
| `ADMIN_INIT_PASSWORD` | No | Initial password for the seeded admin account on first boot; if unset, a random password is generated and logged once locally |
| `FRONTEND_URL` | Yes (prod) | Allowed frontend origin (e.g. `https://bnnchamploo.github.io`) |
| `BACKEND_PUBLIC_URL` | For OAuth | Public backend base URL used to build OAuth callback URIs |
| `FLY_VOLUME_PATH` | Fly.io | Persistent storage mount path for SQLite DB and uploads |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Optional | Enables GitHub OAuth (`read:user` scope only); button stays hidden when unset |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Enables Google OAuth (`openid profile` scope only); button stays hidden when unset |

---

## 中文概览

**班德尔密林**是一个面向论坛体创作者的浏览器叙事工坊，将剧本写作与论坛排版、长图导出彻底分离：

- **双栏创作工作台**：桌面端左侧编排楼层剧本（支持拖拽改序、引用回复、快捷追楼），右侧实时预览手机 `390px` / `430px` 或桌面论坛排版；移动端支持「编排 / 预览 / 导出」三段切换。
- **免登录沙盒与多用户云端隔离**：访客无需登录即可浏览中英文示例帖，并在本地浏览器沙盒直接编辑、导图及导入导出 `.json`；登录创作者账号后可在多设备间同步个人隔离空间。
- **角色库与账号解耦**：内置 165+ 位英雄与创作者私有自建角色，不再混用登录账号；支持 GitHub / Google OAuth 2.0（仅读取公开昵称与头像，不申请或存储邮箱）与加固版账号密码双轨登录。
- **快照与自动分页切图导出**：支持整帖长图、指定楼层区间、按每 `5 / 10 / 15` 层自动分页切图、独立暗金/浅色导出主题、`2x`/`3x` 高清倍率、`.zip` 打包下载与一键复制图片。
- **双语界面**：右上角可随时切换 `EN / 中文` 界面。

## License

MIT
