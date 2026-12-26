import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const CONTENT_DIR = path.join(ROOT, 'content');
export const POSTS_DIR = path.join(CONTENT_DIR, 'posts');
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const ASSETS_DIR = path.join(ROOT, 'assets');

const DEFAULT_SITE = {
  title: '纸间',
  tagline: '一本慢慢写的生活杂志',
  description: '记录阅读、生活与灵感的个人博客。',
  author: '小舟',
  authorBio: '喜欢在清晨写字的人。',
  avatar: '',
  logo: '',
  heroBg: '',
  announcement: '欢迎来到我的小站！这里记录阅读、生活与灵感，慢慢写，慢慢看。',
  footerNote: '用 Markdown 写作。',
  footerExtra: '',
  galleryEyebrow: 'Gallery',
  galleryTitle: '相册',
  galleryDesc: '用照片收藏的那些瞬间，点击可以放大查看。',
  giscusRepo: '',
  giscusRepoId: '',
  giscusCategory: '',
  giscusCategoryId: '',
};

/* ------------------------------------------------------------------ */
/*  工具函数                                                           */
/* ------------------------------------------------------------------ */

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str = '') {
  return escapeHtml(str).replace(/'/g, '&#39;');
}

function stripQuotes(v) {
  v = v.trim();
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {
      return v.slice(1, -1);
    }
  }
  if (v.length >= 2 && v.startsWith("'") && v.endsWith("'")) {
    return v.slice(1, -1);
  }
  return v;
}

function joinLines(a, b) {
  if (!a) return b;
  if (!b) return a;
  const cjk = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]$/;
  const cjkNext = /^[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
  return cjk.test(a) || cjkNext.test(b) ? a + b : a + ' ' + b;
}

function stripMarkdown(text = '') {
  return String(text)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyHeading(text) {
  const base = stripMarkdown(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'section';
}

export function formatDate(dateStr, style = 'dot') {
  const m = String(dateStr || '').match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (!m) return String(dateStr || '');
  const [, y, mo, d] = m;
  if (style === 'cn') return `${y} 年 ${Number(mo)} 月 ${Number(d)} 日`;
  return `${y}.${String(mo).padStart(2, '0')}.${String(d).padStart(2, '0')}`;
}

export function readingTime(text = '') {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.ceil(cjk / 320 + words / 200));
}

function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ------------------------------------------------------------------ */
/*  Front matter                                                        */
/* ------------------------------------------------------------------ */

export function parseFrontMatter(raw) {
  const normalized = String(raw).replace(/\r\n/g, '\n');
  const meta = {};
  let body = normalized;

  if (normalized.startsWith('---\n')) {
    const end = normalized.indexOf('\n---', 4);
    if (end !== -1) {
      const fm = normalized.slice(4, end);
      body = normalized.slice(end + 4).replace(/^\n+/, '');
      for (const line of fm.split('\n')) {
        if (!line.trim() || line.trim().startsWith('#')) continue;
        const idx = line.indexOf(':');
        if (idx === -1) continue;
        const key = line.slice(0, idx).trim();
        const valRaw = line.slice(idx + 1).trim();
        if (key === 'tags') {
          if (valRaw.startsWith('[') && valRaw.endsWith(']')) {
            meta.tags = valRaw
              .slice(1, -1)
              .split(',')
              .map((t) => stripQuotes(t))
              .filter(Boolean);
          } else {
            meta.tags = valRaw
              .split(',')
              .map((t) => stripQuotes(t))
              .filter(Boolean);
          }
        } else if (key === 'featured') {
          meta.featured = valRaw === 'true';
        } else if (key === 'pinned') {
          meta.pinned = valRaw === 'true';
        } else {
          meta[key] = stripQuotes(valRaw);
        }
      }
    }
  }

  if (!Array.isArray(meta.tags)) meta.tags = meta.tags ? [meta.tags] : [];
  meta.tags = meta.tags.map((t) => String(t).trim()).filter(Boolean);
  if (!meta.date) meta.date = todayString();
  meta.date = normalizeDate(meta.date);
  return { meta, body };
}

function normalizeDate(v) {
  const m = String(v).match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (!m) return String(v);
  return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
}

function yamlValue(v) {
  if (Array.isArray(v)) return `[${v.join(', ')}]`;
  if (typeof v === 'boolean') return String(v);
  const s = String(v);
  if (s === '') return '""';
  const plain =
    !/^[\s]|[\s]$/.test(s) &&
    !/[:#\[\]{}&*!|>'"%@`,]/.test(s) &&
    !/^[-?]/.test(s);
  return plain ? s : JSON.stringify(s);
}

export function serializePost({ meta = {}, body = '' }) {
  const lines = ['---'];
  lines.push(`title: ${yamlValue(meta.title || '未命名文章')}`);
  lines.push(`date: ${normalizeDate(meta.date || todayString())}`);
  if (Array.isArray(meta.tags) && meta.tags.length) lines.push(`tags: ${yamlValue(meta.tags)}`);
  if (meta.excerpt) lines.push(`excerpt: ${yamlValue(meta.excerpt)}`);
  if (meta.cover) lines.push(`cover: ${yamlValue(meta.cover)}`);
  if (meta.featured) lines.push('featured: true');
  if (meta.pinned) lines.push('pinned: true');
  lines.push('---', '');
  return lines.join('\n') + '\n' + String(body).trim() + '\n';
}

/* ------------------------------------------------------------------ */
/*  Markdown 渲染（零依赖）                                             */
/* ------------------------------------------------------------------ */

export function renderMarkdown(md = '') {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const state = { toc: [], usedIds: new Map() };
  const html = parseBlocks(lines, state);
  return { html, toc: state.toc };
}

function uniqueId(base, state) {
  const count = state.usedIds.get(base) || 0;
  state.usedIds.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

function parseBlocks(lines, state) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // 代码块
    if (/^\s*```/.test(line)) {
      const lang = line.trim().slice(3).trim();
      const code = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const label = lang ? `<span class="code-lang">${escapeHtml(lang)}</span>` : '';
      out.push(
        `<div class="code-wrap">${label}<pre><code>${escapeHtml(code.join('\n'))}</code></pre></div>`
      );
      continue;
    }

    // 标题
    const hm = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (hm) {
      let level = hm[1].length;
      if (level === 1) level = 2;
      const text = hm[2];
      const id = uniqueId(slugifyHeading(text), state);
      if (level <= 3) state.toc.push({ level, text: stripMarkdown(text), id });
      out.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
      i++;
      continue;
    }

    // 分隔线
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    // 表格
    if (isTableStart(lines, i)) {
      const { html, next } = renderTable(lines, i);
      out.push(html);
      i = next;
      continue;
    }

    // 引用
    if (/^\s*>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${parseBlocks(buf, state)}</blockquote>`);
      continue;
    }

    // 列表
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      const { html, next } = renderList(lines, i);
      out.push(html);
      i = next;
      continue;
    }

    // 段落
    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (!cur.trim()) break;
      if (
        paraLines.length > 0 &&
        (/^#{1,6}\s/.test(cur) ||
          /^\s*```/.test(cur) ||
          /^\s*>\s?/.test(cur) ||
          /^\s*([-*+]|\d+[.)])\s+/.test(cur) ||
          /^\s*([-*_])\s*(\1\s*){2,}$/.test(cur) ||
          isTableStart(lines, i))
      ) {
        break;
      }
      paraLines.push(cur.trim());
      i++;
    }
    const merged = paraLines.reduce((acc, l) => joinLines(acc, l), '');
    out.push(`<p>${renderInline(merged)}</p>`);
  }

  return out.join('\n');
}

function renderList(lines, start) {
  const first = lines[start];
  const ordered = /^\s*\d+[.)]\s+/.test(first);
  const itemRe = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*+]\s+(.*)$/;
  const items = [];
  let i = start;

  while (i < lines.length) {
    const m = lines[i].match(itemRe);
    if (m) {
      items.push(m[1]);
      i++;
    } else if (/^\s{2,}\S/.test(lines[i]) && items.length > 0 && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
      items[items.length - 1] = joinLines(items[items.length - 1], lines[i].trim());
      i++;
    } else {
      break;
    }
  }

  const isTask = !ordered && items.some((it) => /^\[[ xX]\]\s+/.test(it));
  const tag = ordered ? 'ol' : 'ul';
  const cls = isTask ? ' class="task-list"' : '';
  const lis = items
    .map((item) => {
      const tm = item.match(/^\[([ xX])\]\s+(.*)$/);
      if (tm) {
        const checked = tm[1].toLowerCase() === 'x';
        const box = `<span class="task-box${checked ? ' is-checked' : ''}" aria-hidden="true"></span>`;
        return `<li class="task-item${checked ? ' is-done' : ''}">${box}<span>${renderInline(tm[2])}</span></li>`;
      }
      return `<li>${renderInline(item)}</li>`;
    })
    .join('\n');

  return { html: `<${tag}${cls}>\n${lis}\n</${tag}>`, next: i };
}

function isTableStart(lines, i) {
  if (i + 1 >= lines.length) return false;
  if (!lines[i].includes('|')) return false;
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1]);
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim());
}

function renderTable(lines, start) {
  const aligns = splitRow(lines[start + 1]).map((c) =>
    c.startsWith(':') && c.endsWith(':')
      ? 'center'
      : c.startsWith(':')
        ? 'left'
        : c.endsWith(':')
          ? 'right'
          : ''
  );
  const headCells = splitRow(lines[start]);
  let i = start + 2;
  let rows = '';
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
    const cells = splitRow(lines[i]);
    rows += `<tr>${cells
      .map(
        (c, j) =>
          `<td${aligns[j] ? ` style="text-align:${aligns[j]}"` : ''}>${renderInline(c)}</td>`
      )
      .join('')}</tr>`;
    i++;
  }
  const thead = headCells
    .map(
      (c, j) =>
        `<th${aligns[j] ? ` style="text-align:${aligns[j]}"` : ''}>${renderInline(c)}</th>`
    )
    .join('');
  const html = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${rows}</tbody></table></div>`;
  return { html, next: i };
}

function renderInline(text) {
  const placeholders = [];
  const stash = (html) => {
    placeholders.push(html);
    return `\u0000${placeholders.length - 1}\u0000`;
  };

  let s = escapeHtml(text);

  // 行内代码
  s = s.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${code}</code>`));

  // 图片（站内上传的图片统一用根路径，避免文章页相对路径失效）
  s = s.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
    (_, alt, src, title) => {
      const fixedSrc = /^images\//.test(src) ? `/${src}` : src;
      return stash(
        `<img src="${fixedSrc}" alt="${alt}" loading="lazy"${title ? ` title="${title}"` : ''}>`
      );
    }
  );

  // 链接
  s = s.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
    (_, label, href, title) => {
      const external = /^https?:\/\//i.test(href);
      return stash(
        `<a href="${href}"${external ? ' target="_blank" rel="noopener"' : ''}${
          title ? ` title="${title}"` : ''
        }>${label}</a>`
      );
    }
  );

  // 强调
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  s = s.replace(/\u0000(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)]);
  return s;
}

/* ------------------------------------------------------------------ */
/*  站点数据加载                                                         */
/* ------------------------------------------------------------------ */

export function loadSite() {
  try {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, 'site.json'), 'utf8');
    return { ...DEFAULT_SITE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SITE };
  }
}

function readJsonFile(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, name), 'utf8'));
  } catch {
    return fallback;
  }
}

export function loadCollections() {
  const friends = readJsonFile('friends.json', []);
  const moments = readJsonFile('moments.json', []);
  const gallery = readJsonFile('gallery.json', []);
  return {
    friends: Array.isArray(friends)
      ? friends.filter((f) => f && String(f.name || '').trim() && String(f.url || '').trim())
      : [],
    moments: Array.isArray(moments)
      ? moments
          .filter((m) => m && String(m.content || '').trim())
          .map((m) => ({ date: normalizeDate(m.date || todayString()), content: String(m.content).trim() }))
          .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      : [],
    gallery: Array.isArray(gallery)
      ? gallery.filter((g) => g && String(g.src || '').trim())
      : [],
  };
}

const PALETTES = [
  { c1: '#d6ecdf', c2: '#f4f8ea', ink: '#2d6a4f' },
  { c1: '#fbe3d6', c2: '#fbf3e2', ink: '#bd5f3f' },
  { c1: '#d9e8f4', c2: '#eef6f0', ink: '#34628c' },
  { c1: '#f8edc4', c2: '#f2f7e9', ink: '#8a6a1f' },
  { c1: '#e8e0f3', c2: '#f8f2ea', ink: '#6a4f8a' },
];

export function loadPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'));
  const posts = files.map((file) => {
    const slug = file.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const { meta, body } = parseFrontMatter(raw);
    const { html, toc } = renderMarkdown(body);
    const plain = stripMarkdown(body);
    const excerpt =
      meta.excerpt || (plain.length > 90 ? plain.slice(0, 90).trimEnd() + '…' : plain);
    return {
      slug,
      title: meta.title || '未命名文章',
      date: meta.date,
      tags: meta.tags,
      cover: meta.cover || '',
      featured: Boolean(meta.featured),
      pinned: Boolean(meta.pinned),
      excerpt,
      body,
      html,
      toc,
      plain,
      minutes: readingTime(body),
      palette: PALETTES[0],
      order: 0,
    };
  });
  posts.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.slug.localeCompare(b.slug);
  });
  posts.forEach((p, i) => {
    p.order = i;
    p.palette = PALETTES[i % PALETTES.length];
  });
  return posts;
}

/* ------------------------------------------------------------------ */
/*  HTML 片段                                                           */
/* ------------------------------------------------------------------ */

function coverHtml(post, { className = '', extra = '' } = {}) {
  if (post.cover) {
    const coverUrl = /^images\//.test(post.cover) ? `/${post.cover}` : post.cover;
    return `<div class="cover cover--img ${className}" style="background-image:url('${escapeAttr(
      coverUrl
    )}')"${extra}></div>`;
  }
  const p = post.palette;
  const label = post.tags[0] || '随笔';
  return `<div class="cover cover--title ${className}" style="--cv1:${p.c1};--cv2:${p.c2};--cv3:${p.ink}"${extra}>
    <span class="cover-no">No.${String(post.order + 1).padStart(2, '0')}</span>
    <span class="cover-title">${escapeHtml(post.title)}</span>
    <span class="cover-label">${escapeHtml(label)}</span>
  </div>`;
}

function tagsHtml(tags = [], base = '', className = 'tags', asLinks = true) {
  return `<div class="${className}">${tags
    .map((t) =>
      asLinks
        ? `<a class="tag" href="${base}tags/${encodeURIComponent(t)}.html">#${escapeHtml(t)}</a>`
        : `<span class="tag">#${escapeHtml(t)}</span>`
    )
    .join('')}</div>`;
}

function assetUrl(url = '', base = '') {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || s.startsWith('/') || /^data:/i.test(s)) return s;
  return `${base}${s}`;
}

function avatarHtml(site, base = '', className = 'avatar-frame') {
  const ch = Array.from(site.author || '作')[0];
  if (site.avatar) {
    return `<div class="${className} has-img"><img src="${escapeAttr(
      assetUrl(site.avatar, base)
    )}" alt="${escapeAttr(site.author || '头像')}"></div>`;
  }
  return `<div class="${className}"><span>${escapeHtml(ch)}</span></div>`;
}

function sidebarHtml(site, collections, posts = []) {
  const { moments, gallery } = collections;
  const postDates = [...new Set(posts.map((p) => p.date).filter(Boolean))].join(',');
  const noticeText = String(site.announcement || '').trim();

  const noticeWidget = noticeText
    ? `<section class="widget widget-notice">
        <div class="widget-head">
          <h3>公告栏</h3>
        </div>
        <p class="notice-text">${escapeHtml(noticeText)}</p>
      </section>`
    : '';

  const calendarWidget = `<section class="widget widget-calendar" data-post-dates="${escapeAttr(postDates)}">
      <div class="widget-head">
        <h3>日历</h3>
        <a href="archive.html">归档 →</a>
      </div>
      <div class="calendar">
        <div class="calendar-head">
          <button type="button" class="cal-nav" data-cal="-1" aria-label="上个月">‹</button>
          <span class="cal-title"></span>
          <button type="button" class="cal-nav" data-cal="1" aria-label="下个月">›</button>
        </div>
        <div class="calendar-weekdays"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div>
        <div class="calendar-grid"></div>
      </div>
    </section>`;

  const momentsWidget = moments.length
    ? `<section class="widget">
        <div class="widget-head">
          <h3>日常说说</h3>
          <a href="moments.html">全部 →</a>
        </div>
        <ul class="moment-mini-list">
          ${moments
            .slice(0, 5)
            .map(
              (m) => `<li class="moment-mini">
                <span class="moment-date">${formatDate(m.date)}</span>
                <p>${escapeHtml(m.content)}</p>
              </li>`
            )
            .join('')}
        </ul>
      </section>`
    : '';

  const galleryWidget = gallery.length
    ? `<section class="widget">
        <div class="widget-head">
          <h3>相册</h3>
          <a href="gallery.html">全部 →</a>
        </div>
        <div class="mini-gallery">
          ${gallery
            .slice(0, 5)
            .map(
              (g) => `<a class="mini-photo" href="${escapeAttr(g.src)}" data-lightbox data-caption="${escapeAttr(
                g.caption || ''
              )}">
                <img src="${escapeAttr(g.src)}" alt="${escapeAttr(g.caption || '照片')}" loading="lazy">
              </a>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  const widgets = [noticeWidget, calendarWidget, momentsWidget, galleryWidget].filter(Boolean);
  if (!widgets.length) return '';
  return `<aside class="home-sidebar">
    ${widgets.join('\n')}
  </aside>`;
}

function postCardHtml(post, base = '') {
  return `<a class="post-card" href="${base}posts/${encodeURIComponent(post.slug)}.html" data-search="${escapeAttr(
    [post.title, post.excerpt, post.tags.join(' ')].join(' ').toLowerCase()
  )}">
    ${coverHtml(post, { className: 'post-card-cover' })}
    <div class="post-card-body">
      ${tagsHtml(post.tags, base, 'tags', false)}
      ${post.pinned ? '<span class="pin-badge">置顶</span>' : ''}
      <h3 class="post-card-title">${escapeHtml(post.title)}</h3>
      <p class="post-card-excerpt">${escapeHtml(post.excerpt)}</p>
      <div class="post-card-meta">
        <span>${formatDate(post.date)}</span>
        <span class="dot"></span>
        <span>约 ${post.minutes} 分钟读完</span>
      </div>
    </div>
  </a>`;
}

/* ------------------------------------------------------------------ */
/*  页面模板                                                            */
/* ------------------------------------------------------------------ */

const ASSET_VERSION = Date.now().toString(36);

function layout({ site, base = '', title, description, active = '', bodyClass = '', content }) {
  const fullTitle = title ? `${title} · ${site.title}` : `${site.title} · ${site.tagline}`;
  const desc = description || site.description;
  const nav = [
    {
      key: 'home',
      href: `${base}index.html`,
      label: '首页',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    },
    {
      key: 'moments',
      href: `${base}moments.html`,
      label: '说说',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.7-3.2A8.5 8.5 0 1 1 21 11.5Z"/></svg>',
    },
    {
      key: 'gallery',
      href: `${base}gallery.html`,
      label: '相册',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-5-5L5 19"/></svg>',
    },
    {
      key: 'friends',
      href: `${base}friends.html`,
      label: '友链',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1 1"/><path d="M14 11a5 5 0 0 0-7.07 0l-2 2A5 5 0 0 0 12 20.07l1-1"/></svg>',
    },
    {
      key: 'archive',
      href: `${base}archive.html`,
      label: '归档',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9"/><path d="M10 13h4"/></svg>',
    },
    {
      key: 'about',
      href: `${base}about.html`,
      label: '关于',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    },
  ];
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeAttr(desc)}">
  <meta property="og:title" content="${escapeAttr(fullTitle)}">
  <meta property="og:description" content="${escapeAttr(desc)}">
  <meta property="og:type" content="website">
  <link rel="icon" href="${base}assets/favicon.svg" type="image/svg+xml">
  <script>
    try {
      var t = localStorage.getItem('zhijian_theme');
      if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.dataset.theme = 'dark';
      }
    } catch (e) {}
  </script>
  <link rel="stylesheet" href="${base}assets/style.css?v=${ASSET_VERSION}">
</head>
<body class="${bodyClass}">
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="${base}index.html">
        <span class="brand-text">
          <strong>${escapeHtml(site.title)}</strong>
        </span>
      </a>
      <div class="header-right">
        <nav class="site-nav" id="site-nav">
          ${nav
            .map(
              (n) =>
                `<a href="${n.href}" class="${n.key === active ? 'is-active' : ''}">${n.icon}<span>${n.label}</span></a>`
            )
            .join('')}
        </nav>
        <button class="theme-toggle" id="theme-toggle" type="button" aria-label="切换到夜间模式" title="切换到夜间模式">
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        </button>
        <button class="nav-toggle" id="nav-toggle" aria-label="打开菜单">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
  </header>
  ${content}
  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <div>
          <strong>${escapeHtml(site.title)}</strong>
          <p>${escapeHtml(site.tagline)}</p>
        </div>
      </div>
      <div class="footer-links">
        ${nav.map((n) => `<a href="${n.href}">${n.label}</a>`).join('')}
      </div>
      <p class="footer-copy">© ${new Date().getFullYear()} ${escapeHtml(site.author)} · ${escapeHtml(
        site.footerNote
      )}</p>
      ${
        String(site.footerExtra || '').trim()
          ? `<p class="footer-extra">${escapeHtml(site.footerExtra.trim()).replace(/\n/g, '<br>')}</p>`
          : ''
      }
    </div>
  </footer>
  <script src="${base}assets/app.js?v=${ASSET_VERSION}" defer></script>
</body>
</html>`;
}

function homePage(site, pagePosts, collections, opts = {}) {
  const allPosts = opts.allPosts || pagePosts;
  const page = opts.page || 1;
  const totalPages = opts.totalPages || 1;
  const avatar = avatarHtml(site, '', 'home-avatar');
  const pageHref = (n) => (n <= 1 ? 'index.html' : `page-${n}.html`);
  const heroBgRaw = String(site.heroBg || '').trim();
  const heroBg =
    /^images\/[A-Za-z0-9._-]+$/.test(heroBgRaw) ||
    /^https?:\/\/[^\s"'()]+$/i.test(heroBgRaw) ||
    /^\/[^\s"'()]+$/.test(heroBgRaw)
      ? heroBgRaw
      : '';

  const intro = `<section class="home-intro home-hero${heroBg ? ' has-hero-bg' : ''}"${
    heroBg ? ` style="--hero-bg:url('${escapeAttr(heroBg)}')"` : ''
  }>
      <div class="home-intro-frame">
        ${avatar}
      </div>
      <p class="home-intro-eyebrow">${escapeHtml(site.tagline || '')}</p>
      <h1 class="home-intro-name">你好，我是${escapeHtml(site.author || '')}</h1>
      <p class="home-intro-bio">${escapeHtml(site.authorBio || site.description || '')}</p>
      <div class="home-intro-actions">
        <a class="btn" href="about.html">
          关于我
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </a>
      </div>
      <a class="hero-scroll" href="#latest" aria-label="向下浏览文章">
        <span>向下浏览</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </a>
    </section>`;

  const grid = `<section class="section" id="latest">
      <div class="section-head">
        <div class="section-title">
          <h2>近期文章</h2>
          <span class="section-en">Recent Stories</span>
        </div>
      </div>
      <div class="latest-search">
        <label class="search-box">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="search-input" placeholder="搜索标题、标签或摘要…" autocomplete="off">
        </label>
      </div>
      <div class="post-grid" id="post-grid">
        ${pagePosts.map((p) => postCardHtml(p)).join('')}
      </div>
      <p class="empty-hint" id="empty-hint" hidden>没有找到相关的文章，换个关键词试试吧。</p>
      ${
        totalPages > 1
          ? `<nav class="pagination" aria-label="文章分页">
              ${
                page > 1
                  ? `<a class="page-btn" href="${pageHref(page - 1)}">← 上一页</a>`
                  : '<span class="page-btn is-disabled">← 上一页</span>'
              }
              <span class="page-info">第 ${page} / ${totalPages} 页</span>
              ${
                page < totalPages
                  ? `<a class="page-btn" href="${pageHref(page + 1)}">下一页 →</a>`
                  : '<span class="page-btn is-disabled">下一页 →</span>'
              }
            </nav>`
          : ''
      }
    </section>`;

  const sidebar = sidebarHtml(site, collections, allPosts);
  const content = `<main>
    ${intro}
    <div class="container home-layout${sidebar ? '' : ' home-layout--single'}">
      <div class="home-main">
        ${grid}
      </div>
      ${sidebar}
    </div>
  </main>`;

  return layout({ site, title: '', description: site.description, active: 'home', bodyClass: 'page-home', content });
}

function collectTags(posts) {
  const map = new Map();
  for (const p of posts) {
    for (const t of p.tags) map.set(t, (map.get(t) || 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function postPage(site, posts, post) {
  const idx = posts.indexOf(post);
  const newer = idx > 0 ? posts[idx - 1] : null;
  const older = idx < posts.length - 1 ? posts[idx + 1] : null;
  const hasToc = post.toc.filter((t) => t.level === 2 || t.level === 3).length >= 2;

  const tocHtml = hasToc
    ? `<aside class="toc">
        <p class="toc-title">目录</p>
        <ul>
          ${post.toc
            .filter((t) => t.level === 2 || t.level === 3)
            .map(
              (t) =>
                `<li class="toc-level-${t.level}"><a href="#${escapeAttr(t.id)}">${escapeHtml(
                  t.text
                )}</a></li>`
            )
            .join('')}
        </ul>
      </aside>`
    : '';

  const navHtml =
    newer || older
      ? `<nav class="post-nav">
          ${
            older
              ? `<a class="post-nav-item" href="${encodeURIComponent(older.slug)}.html">
                  <span class="post-nav-dir">← 上一篇</span>
                  <strong>${escapeHtml(older.title)}</strong>
                </a>`
              : '<span></span>'
          }
          ${
            newer
              ? `<a class="post-nav-item is-next" href="${encodeURIComponent(newer.slug)}.html">
                  <span class="post-nav-dir">下一篇 →</span>
                  <strong>${escapeHtml(newer.title)}</strong>
                </a>`
              : '<span></span>'
          }
        </nav>`
      : '';

  const content = `<div class="reading-progress"><div id="reading-bar"></div></div>
  <main class="article-shell container">
    <a class="back-link" href="../index.html">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>
      返回首页
    </a>
    <header class="article-head">
      ${tagsHtml(post.tags, '../')}
      <h1 class="article-title">${escapeHtml(post.title)}</h1>
      <p class="article-excerpt">${escapeHtml(post.excerpt)}</p>
      <div class="article-meta">
        <span class="avatar">${
          site.avatar
            ? `<img src="${escapeAttr(assetUrl(site.avatar, '../'))}" alt="">`
            : escapeHtml(Array.from(site.author || '作')[0])
        }</span>
        <span class="meta-author">${escapeHtml(site.author)}</span>
        <span class="meta-dot">·</span>
        <time datetime="${escapeAttr(post.date)}">${formatDate(post.date, 'cn')}</time>
        <span class="meta-dot">·</span>
        <span>约 ${post.minutes} 分钟读完</span>
      </div>
    </header>
    <div class="article-cover-wrap">${coverHtml(post, { className: 'article-cover' })}</div>
    <div class="article-layout${hasToc ? ' has-toc' : ''}">
      <article class="prose" id="article-body">
        ${post.html}
      </article>
      ${tocHtml}
    </div>
    ${navHtml}
    ${commentsHtml(site)}
  </main>`;

  return layout({
    site,
    base: '../',
    title: post.title,
    description: post.excerpt,
    active: 'home',
    bodyClass: 'page-post',
    content,
  });
}

function commentsHtml(site) {
  const repo = String(site.giscusRepo || '').trim();
  const repoId = String(site.giscusRepoId || '').trim();
  const category = String(site.giscusCategory || '').trim() || 'Announcements';
  const categoryId = String(site.giscusCategoryId || '').trim();
  const configured = repo && repoId && categoryId;

  const head = `<div class="comments-head">
      <p class="comments-eyebrow">Comments</p>
      <h2 class="comments-title">评论区</h2>
      ${configured ? '<p class="comments-desc">使用 GitHub 账号登录后即可留言，评论会保存在仓库的 Discussions 里。</p>' : ''}
    </div>`;

  if (configured) {
    return `<section class="comments" id="comments">
    ${head}
    <div class="comments-box">
      <div class="giscus" id="giscus-container"
        data-repo="${escapeAttr(repo)}"
        data-repo-id="${escapeAttr(repoId)}"
        data-category="${escapeAttr(category)}"
        data-category-id="${escapeAttr(categoryId)}"></div>
    </div>
  </section>`;
  }

  return `<section class="comments" id="comments">
    ${head}
    <div class="comments-empty">
      <span class="comments-empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.7-3.2A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 10.5h7M8.5 14h4.5"/></svg>
      </span>
      <strong>评论区即将开放</strong>
      <p>站点主人还未启用评论服务，很快就会在这里和大家见面，敬请期待。</p>
    </div>
  </section>`;
}

function archivePage(site, posts) {
  const groups = new Map();
  for (const p of posts) {
    const year = (p.date || '').slice(0, 4) || '未分类';
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(p);
  }
  const years = [...groups.keys()].sort((a, b) => (a < b ? 1 : -1));

  const list = years
    .map(
      (year) => `<details class="archive-year">
        <summary class="archive-year-title">
          <span class="archive-year-num">${escapeHtml(year)}</span>
          <span class="archive-year-toggle">归档</span>
          <em>${groups.get(year).length} 篇</em>
          <span class="archive-year-arrow" aria-hidden="true">▾</span>
        </summary>
        <ul class="archive-list">
          ${groups
            .get(year)
            .map(
              (p) => `<li class="archive-item">
                <span class="archive-date">${formatDate(p.date).slice(5)}</span>
                <a class="archive-link" href="posts/${encodeURIComponent(p.slug)}.html">
                  <span class="archive-title">${escapeHtml(p.title)}</span>
                  <span class="archive-tags">${p.tags.map((t) => `#${escapeHtml(t)}`).join(' ')}</span>
                </a>
                <span class="archive-time">${p.minutes} min</span>
              </li>`
            )
            .join('')}
        </ul>
      </details>`
    )
    .join('');

  const allTags = collectTags(posts);
  const tagSection =
    allTags.length > 0
      ? `<section class="section tag-section">
          <div class="section-head">
            <div class="section-title">
              <h2>按主题浏览</h2>
              <span class="section-en">Topics</span>
            </div>
          </div>
          <div class="tag-cloud">
            ${allTags
              .map(
                ([tag, count]) =>
                  `<a class="tag-chip" href="tags/${encodeURIComponent(tag)}.html"><span>#</span>${escapeHtml(
                    tag
                  )}<em>${count}</em></a>`
              )
              .join('')}
          </div>
        </section>`
      : '';

  const content = `<main class="container page-shell">
    <header class="page-head">
      <p class="eyebrow"><span class="eyebrow-line"></span>Archive</p>
      <h1 class="page-title">文章归档</h1>
      <p class="page-desc">目前一共写了 ${posts.length} 篇文章，点击年份后面的「归档」展开查看。</p>
    </header>
    <div class="archive-body">${list || '<p class="empty-hint">还没有文章，敬请期待。</p>'}</div>
    ${tagSection}
  </main>`;

  return layout({
    site,
    title: '归档',
    description: `文章归档 - ${site.title}`,
    active: 'archive',
    bodyClass: 'page-archive',
    content,
  });
}

function tagPage(site, posts, tag, tagPosts) {
  const content = `<main class="container page-shell">
    <header class="page-head">
      <p class="eyebrow"><span class="eyebrow-line"></span>Topic</p>
      <h1 class="page-title">#${escapeHtml(tag)}</h1>
      <p class="page-desc">这个主题下共有 ${tagPosts.length} 篇文章。</p>
    </header>
    <div class="post-grid">
      ${tagPosts.map((p) => postCardHtml(p, '../')).join('')}
    </div>
    <p class="page-back"><a class="btn btn-ghost" href="../index.html">← 回到首页</a></p>
  </main>`;

  return layout({
    site,
    base: '../',
    title: `#${tag}`,
    description: `关于「${tag}」的文章 - ${site.title}`,
    active: '',
    bodyClass: 'page-tag',
    content,
  });
}

function momentsPage(site, collections) {
  const { moments } = collections;
  const content = `<main class="container page-shell">
    <header class="page-head">
      <p class="eyebrow"><span class="eyebrow-line"></span>Moments</p>
      <h1 class="page-title">日常说说</h1>
      <p class="page-desc">一些不写成长文的小事，随手记在这里。</p>
    </header>
    ${
      moments.length
        ? `<div class="moments-timeline">
            ${moments
              .map(
                (m) => `<article class="moment-item">
                  <span class="moment-marker" aria-hidden="true"></span>
                  <time class="moment-time" datetime="${escapeAttr(m.date)}">${formatDate(
                    m.date,
                    'cn'
                  )}</time>
                  <p class="moment-text">${escapeHtml(m.content).replace(/\n/g, '<br>')}</p>
                </article>`
              )
              .join('')}
          </div>`
        : '<p class="empty-hint">还没有说说。</p>'
    }
  </main>`;

  return layout({
    site,
    title: '日常说说',
    description: `日常说说 - ${site.tagline}`,
    active: 'moments',
    bodyClass: 'page-moments',
    content,
  });
}

function friendsPage(site, collections) {
  const { friends } = collections;
  const palette = ['#d6ecdf', '#fbe3d6', '#d9e8f4', '#f8edc4', '#e8e0f3'];
  const cards = friends
    .map((f, i) => {
      const ch = Array.from(f.name)[0] || '友';
      const bg = palette[i % palette.length];
      let host = '';
      try {
        host = new URL(f.url).hostname.replace(/^www\./, '');
      } catch {
        host = f.url;
      }
      const avatar = String(f.avatar || '').trim();
      const hasAvatar =
        /^images\/[A-Za-z0-9._-]+$/.test(avatar) || /^https?:\/\//i.test(avatar) || avatar.startsWith('/');
      const avatarHtml = hasAvatar
        ? `<span class="friend-card-avatar friend-card-avatar-img"><img src="${escapeAttr(avatar)}" alt="" loading="lazy"></span>`
        : `<span class="friend-card-avatar" style="background:${bg}">${escapeHtml(ch)}</span>`;
      return `<a class="friend-card" href="${escapeAttr(f.url)}" target="_blank" rel="noopener">
        ${avatarHtml}
        <span class="friend-card-info">
          <strong>${escapeHtml(f.name)}</strong>
          ${f.desc ? `<p>${escapeHtml(f.desc)}</p>` : ''}
          <small>${escapeHtml(host)}<span aria-hidden="true">↗</span></small>
        </span>
      </a>`;
    })
    .join('');

  const content = `<main class="container page-shell">
    <header class="page-head">
      <p class="eyebrow"><span class="eyebrow-line"></span>Friends</p>
      <h1 class="page-title">友情链接</h1>
      <p class="page-desc">一些值得常去看看的地方，点击卡片即可前往。</p>
    </header>
    ${
      friends.length
        ? `<div class="friends-page-grid">${cards}</div>`
        : '<p class="empty-hint">还没有友链。</p>'
    }
  </main>`;

  return layout({
    site,
    title: '友链',
    description: `友情链接 - ${site.title}`,
    active: 'friends',
    bodyClass: 'page-friends',
    content,
  });
}

function galleryPage(site, collections) {
  const { gallery } = collections;
  const gEyebrow = String(site.galleryEyebrow || '').trim();
  const gTitle = String(site.galleryTitle || '').trim() || '相册';
  const gDesc = String(site.galleryDesc || '').trim();
  const content = `<main class="container page-shell">
    <header class="page-head">
      ${gEyebrow ? `<p class="eyebrow"><span class="eyebrow-line"></span>${escapeHtml(gEyebrow)}</p>` : ''}
      <h1 class="page-title">${escapeHtml(gTitle)}</h1>
      ${gDesc ? `<p class="page-desc">${escapeHtml(gDesc)}</p>` : ''}
    </header>
    ${
      gallery.length
        ? `<div class="gallery-grid">
            ${gallery
              .map(
                (g) => `<figure class="gallery-item">
                  <a href="${escapeAttr(g.src)}" data-lightbox data-caption="${escapeAttr(
                    g.caption || ''
                  )}">
                    <img src="${escapeAttr(g.src)}" alt="${escapeAttr(
                      g.caption || '照片'
                    )}" loading="lazy">
                  </a>
                  ${g.caption ? `<figcaption>${escapeHtml(g.caption)}</figcaption>` : ''}
                </figure>`
              )
              .join('')}
          </div>`
        : '<p class="empty-hint">相册还是空的。</p>'
    }
  </main>`;

  return layout({
    site,
    title: gTitle,
    description: `${gTitle} - ${site.tagline}`,
    active: 'gallery',
    bodyClass: 'page-gallery',
    content,
  });
}

function aboutPage(site, about) {
  const { html } = renderMarkdown(about);
  const content = `<main class="container page-shell about-shell">
    <section class="about-hero">
      ${avatarHtml(site, '', 'about-avatar')}
      <div>
        <p class="eyebrow"><span class="eyebrow-line"></span>About</p>
        <h1 class="page-title">关于「${escapeHtml(site.title)}」</h1>
        <p class="page-desc">${escapeHtml(site.tagline)}</p>
      </div>
    </section>
    <div class="about-card">
      <article class="prose">${html}</article>
    </div>
  </main>`;

  return layout({
    site,
    title: '关于',
    description: `关于 ${site.title} - ${site.tagline}`,
    active: 'about',
    bodyClass: 'page-about',
    content,
  });
}

/* ------------------------------------------------------------------ */
/*  构建                                                               */
/* ------------------------------------------------------------------ */

export function buildSite({ quiet = false } = {}) {
  const site = loadSite();
  const posts = loadPosts();
  const collections = loadCollections();

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  for (const dir of ['posts', 'tags', 'assets', 'images']) {
    fs.rmSync(path.join(PUBLIC_DIR, dir), { recursive: true, force: true });
    fs.mkdirSync(path.join(PUBLIC_DIR, dir), { recursive: true });
  }

  // 静态资源
  for (const file of ['style.css', 'app.js', 'favicon.svg']) {
    fs.copyFileSync(path.join(ASSETS_DIR, file), path.join(PUBLIC_DIR, 'assets', file));
  }
  // 在线写作台（GitHub 模式，线上可通过 /admin.html 打开）
  fs.copyFileSync(path.join(ASSETS_DIR, 'admin.html'), path.join(PUBLIC_DIR, 'admin.html'));

  // 上传的图片（头像、相册等）
  const imagesSrc = path.join(CONTENT_DIR, 'images');
  if (fs.existsSync(imagesSrc)) {
    fs.cpSync(imagesSrc, path.join(PUBLIC_DIR, 'images'), { recursive: true });
  }

  // 首页（每页 5 篇，自动分页） / 说说 / 相册 / 归档 / 关于
  for (const file of fs.readdirSync(PUBLIC_DIR)) {
    if (/^page-\d+\.html$/.test(file)) fs.rmSync(path.join(PUBLIC_DIR, file));
  }
  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  for (let page = 1; page <= totalPages; page++) {
    const pagePosts = posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const html = homePage(site, pagePosts, collections, { allPosts: posts, page, totalPages });
    const file = page === 1 ? 'index.html' : `page-${page}.html`;
    fs.writeFileSync(path.join(PUBLIC_DIR, file), html);
  }
  fs.writeFileSync(path.join(PUBLIC_DIR, 'moments.html'), momentsPage(site, collections));
  fs.writeFileSync(path.join(PUBLIC_DIR, 'gallery.html'), galleryPage(site, collections));
  fs.writeFileSync(path.join(PUBLIC_DIR, 'friends.html'), friendsPage(site, collections));
  fs.writeFileSync(path.join(PUBLIC_DIR, 'archive.html'), archivePage(site, posts));

  const aboutPath = path.join(CONTENT_DIR, 'about.md');
  const aboutMd = fs.existsSync(aboutPath)
    ? fs.readFileSync(aboutPath, 'utf8')
    : '这个人很神秘，什么都没有留下。';
  fs.writeFileSync(path.join(PUBLIC_DIR, 'about.html'), aboutPage(site, aboutMd));

  // 文章页
  for (const post of posts) {
    fs.writeFileSync(
      path.join(PUBLIC_DIR, 'posts', `${post.slug}.html`),
      postPage(site, posts, post)
    );
  }

  // 标签页
  const tagMap = new Map();
  for (const p of posts) {
    for (const t of p.tags) {
      if (!tagMap.has(t)) tagMap.set(t, []);
      tagMap.get(t).push(p);
    }
  }
  for (const [tag, tagPosts] of tagMap) {
    const safeName = tag.replace(/[\\/]/g, '-');
    fs.writeFileSync(path.join(PUBLIC_DIR, 'tags', `${safeName}.html`), tagPage(site, posts, tag, tagPosts));
  }

  // 写作台预览数据（免登录预览界面用）
  const previewPosts = {};
  if (fs.existsSync(POSTS_DIR)) {
    for (const file of fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'))) {
      previewPosts[file.replace(/\.md$/i, '')] = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    }
  }
  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'admin-preview.json'),
    JSON.stringify({
      site,
      about: aboutMd.trim(),
      friends: collections.friends,
      moments: collections.moments,
      gallery: collections.gallery,
      posts: previewPosts,
    })
  );

  if (!quiet) {
    console.log(`✿ 构建完成：${posts.length} 篇文章 → public/`);
  }
  return { site, posts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildSite();
}
