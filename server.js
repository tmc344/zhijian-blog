import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  PUBLIC_DIR,
  CONTENT_DIR,
  POSTS_DIR,
  ASSETS_DIR,
  buildSite,
  loadPosts,
  loadSite,
  loadCollections,
  parseFrontMatter,
  serializePost,
  renderMarkdown,
} from './build.js';

const PORT = Number(process.env.PORT) || 4321;
const HOST = process.env.HOST || '::';
const SLUG_RE = /^[a-z0-9][a-z0-9-_]*$/;
const IMAGES_DIR = path.join(CONTENT_DIR, 'images');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) {
        reject(new Error('请求内容过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function nowSlug() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `post-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(
    d.getMinutes()
  )}`;
}

function sanitizeSlug(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-_]/g, '');
}

function normalizeUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) return s;
  return `https://${s}`;
}

function normalizeSettings(payload = {}) {
  const current = loadSite();
  const input = payload.site && typeof payload.site === 'object' ? payload.site : {};
  const str = (v, fallback, max) => {
    const s = String(v === undefined || v === null ? fallback : v).trim();
    return s.slice(0, max);
  };
  const avatarRaw = str(input.avatar, current.avatar || '', 300);
  const avatar = /^images\/[A-Za-z0-9._-]+$/.test(avatarRaw) || /^https?:\/\//i.test(avatarRaw)
    ? avatarRaw
    : '';
  const logoRaw = str(input.logo, current.logo || '', 300);
  const logo = /^images\/[A-Za-z0-9._-]+$/.test(logoRaw) || /^https?:\/\//i.test(logoRaw)
    ? logoRaw
    : '';
  const site = {
    title: str(input.title, current.title, 60) || '我的博客',
    tagline: str(input.tagline, current.tagline, 80),
    description: str(input.description, current.description, 200),
    author: str(input.author, current.author, 40),
    authorBio: str(input.authorBio, current.authorBio, 300),
    avatar,
    logo,
    announcement: str(input.announcement, current.announcement || '', 300),
    footerNote: str(input.footerNote, current.footerNote, 200),
    footerExtra: str(input.footerExtra, current.footerExtra || '', 500),
    giscusRepo: str(input.giscusRepo, current.giscusRepo || '', 120),
    giscusRepoId: str(input.giscusRepoId, current.giscusRepoId || '', 120),
    giscusCategory: str(input.giscusCategory, current.giscusCategory || '', 80),
    giscusCategoryId: str(input.giscusCategoryId, current.giscusCategoryId || '', 120),
  };

  const friends = (Array.isArray(payload.friends) ? payload.friends : [])
    .map((f) => ({
      name: String((f && f.name) || '').trim().slice(0, 40),
      url: normalizeUrl(f && f.url).slice(0, 300),
      desc: String((f && f.desc) || '').trim().slice(0, 100),
    }))
    .filter((f) => f.name && f.url)
    .slice(0, 100);

  const moments = (Array.isArray(payload.moments) ? payload.moments : [])
    .map((m) => ({
      date: /^\d{4}-\d{2}-\d{2}$/.test(String((m && m.date) || ''))
        ? m.date
        : todayString(),
      content: String((m && m.content) || '').trim().slice(0, 500),
    }))
    .filter((m) => m.content)
    .slice(0, 300);

  const gallery = (Array.isArray(payload.gallery) ? payload.gallery : [])
    .map((g) => ({
      src: String((g && g.src) || '').trim(),
      caption: String((g && g.caption) || '').trim().slice(0, 100),
    }))
    .filter(
      (g) =>
        /^images\/[A-Za-z0-9._-]+$/.test(g.src) ||
        /^https?:\/\//i.test(g.src) ||
        g.src.startsWith('/')
    )
    .slice(0, 300);

  return { site, friends, moments, gallery };
}

function normalizeMeta(input = {}) {
  return {
    title: String(input.title || '').trim(),
    date: String(input.date || todayString()).trim(),
    tags: Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim()).filter(Boolean)
      : String(input.tags || '')
          .split(/[,，]/)
          .map((t) => t.trim())
          .filter(Boolean),
    excerpt: String(input.excerpt || '').trim(),
    cover: String(input.cover || '').trim(),
    featured: Boolean(input.featured),
  };
}

/* ---------------- API ---------------- */

async function handleApi(req, res, url) {
  const route = url.pathname;

  if (route === '/api/ping' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, local: true });
  }

  if (route === '/api/posts' && req.method === 'GET') {
    const posts = loadPosts().map((p) => ({
      slug: p.slug,
      title: p.title,
      date: p.date,
      tags: p.tags,
      excerpt: p.excerpt,
      minutes: p.minutes,
      featured: p.featured,
    }));
    return sendJson(res, 200, { ok: true, posts });
  }

  if (route === '/api/site' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, site: loadSite() });
  }

  if (route === '/api/post' && req.method === 'GET') {
    const slug = sanitizeSlug(url.searchParams.get('slug'));
    if (!SLUG_RE.test(slug)) return sendJson(res, 400, { ok: false, error: '无效的文章链接' });
    const file = path.join(POSTS_DIR, `${slug}.md`);
    if (!fs.existsSync(file)) return sendJson(res, 404, { ok: false, error: '文章不存在' });
    const raw = fs.readFileSync(file, 'utf8');
    const { meta, body } = parseFrontMatter(raw);
    return sendJson(res, 200, {
      ok: true,
      post: { slug, meta: normalizeMeta(meta), body },
    });
  }

  if (route === '/api/post' && req.method === 'POST') {
    try {
      const payload = JSON.parse((await readBody(req)) || '{}');
      let slug = sanitizeSlug(payload.slug);
      if (!slug) slug = nowSlug();
      if (!SLUG_RE.test(slug)) {
        return sendJson(res, 400, {
          ok: false,
          error: '链接只能使用小写字母、数字、短横线（-）和下划线（_）',
        });
      }
      const meta = normalizeMeta(payload.meta);
      if (!meta.title) return sendJson(res, 400, { ok: false, error: '请填写文章标题' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) {
        return sendJson(res, 400, { ok: false, error: '日期格式应为 YYYY-MM-DD' });
      }
      fs.mkdirSync(POSTS_DIR, { recursive: true });
      const content = serializePost({ meta, body: String(payload.body || '') });
      fs.writeFileSync(path.join(POSTS_DIR, `${slug}.md`), content, 'utf8');
      buildSite({ quiet: true });
      return sendJson(res, 200, { ok: true, slug });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: `保存失败：${err.message}` });
    }
  }

  if (route === '/api/post' && req.method === 'DELETE') {
    const slug = sanitizeSlug(url.searchParams.get('slug'));
    if (!SLUG_RE.test(slug)) return sendJson(res, 400, { ok: false, error: '无效的文章链接' });
    const file = path.join(POSTS_DIR, `${slug}.md`);
    if (!fs.existsSync(file)) return sendJson(res, 404, { ok: false, error: '文章不存在' });
    fs.unlinkSync(file);
    buildSite({ quiet: true });
    return sendJson(res, 200, { ok: true });
  }

  if (route === '/api/preview' && req.method === 'POST') {
    try {
      const payload = JSON.parse((await readBody(req)) || '{}');
      const { html, toc } = renderMarkdown(String(payload.body || ''));
      return sendJson(res, 200, { ok: true, html, toc });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (route === '/api/settings' && req.method === 'GET') {
    const collections = loadCollections();
    return sendJson(res, 200, {
      ok: true,
      site: loadSite(),
      friends: collections.friends,
      moments: collections.moments,
      gallery: collections.gallery,
    });
  }

  if (route === '/api/settings' && req.method === 'POST') {
    try {
      const payload = JSON.parse((await readBody(req)) || '{}');
      const data = normalizeSettings(payload);
      const writeJson = (name, value) =>
        fs.writeFileSync(
          path.join(CONTENT_DIR, name),
          JSON.stringify(value, null, 2) + '\n',
          'utf8'
        );
      writeJson('site.json', data.site);
      writeJson('friends.json', data.friends);
      writeJson('moments.json', data.moments);
      writeJson('gallery.json', data.gallery);
      buildSite({ quiet: true });
      return sendJson(res, 200, { ok: true, ...data });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: `保存失败：${err.message}` });
    }
  }

  if (route === '/api/upload' && req.method === 'POST') {
    try {
      const payload = JSON.parse((await readBody(req)) || '{}');
      const dataUrl = String(payload.dataUrl || '');
      const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/);
      if (!match) {
        return sendJson(res, 400, {
          ok: false,
          error: '仅支持 PNG、JPG、WEBP、GIF 格式的图片',
        });
      }
      const mime = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 5 * 1024 * 1024) {
        return sendJson(res, 400, { ok: false, error: '图片不能超过 5MB' });
      }
      const extMap = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      const ext = extMap[mime];
      const base = String(payload.filename || '')
        .replace(/\.[^.]*$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '')
        .slice(0, 24);
      const name = `${base || 'img'}-${Date.now().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 6)}.${ext}`;
      fs.mkdirSync(IMAGES_DIR, { recursive: true });
      fs.writeFileSync(path.join(IMAGES_DIR, name), buffer);
      buildSite({ quiet: true });
      return sendJson(res, 200, { ok: true, path: `images/${name}` });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: `上传失败：${err.message}` });
    }
  }

  return sendJson(res, 404, { ok: false, error: '接口不存在' });
}

/* ---------------- 静态文件 / 写作台 ---------------- */

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const stream = fs.createReadStream(filePath);
  stream.on('open', () => {
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    stream.pipe(res);
  });
  stream.on('error', () => {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('读取文件失败');
  });
}

function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (pathname === '/' || pathname === '/index.html') {
    pathname = '/index.html';
  }

  if (pathname === '/admin' || pathname === '/admin/') {
    return serveFile(res, path.join(ASSETS_DIR, 'admin.html'));
  }

  const target = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!target.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    return serveFile(res, target);
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>页面没有找到 · 纸间</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f4ec;color:#1d2a23;font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif;text-align:center;padding:24px}
  h1{font-family:"Songti SC",STSong,Georgia,serif;font-size:clamp(2rem,6vw,3.2rem);margin:0 0 12px}
  p{color:#77857c;margin:0 0 26px}
  a{display:inline-block;padding:10px 22px;border-radius:999px;background:#2d6a4f;color:#fffdf8;text-decoration:none;font-size:14px;font-weight:600}
</style></head>
<body><div><h1>404</h1><p>这一页像是被风吹走了。</p><a href="/">回到首页</a></div></body></html>`);
}

/* ---------------- 启动 ---------------- */

buildSite();

fs.watch(CONTENT_DIR, { recursive: true }, () => {
  clearTimeout(watchTimer);
  watchTimer = setTimeout(() => {
    try {
      buildSite({ quiet: true });
      console.log(`↻ 内容已更新，重新生成完毕（${new Date().toLocaleTimeString('zh-CN')}）`);
    } catch (err) {
      console.error('构建失败：', err.message);
    }
  }, 180);
});

let watchTimer = null;

fs.watch(ASSETS_DIR, { recursive: true }, () => {
  clearTimeout(assetTimer);
  assetTimer = setTimeout(() => {
    try {
      buildSite({ quiet: true });
      console.log('↻ 样式资源已更新');
    } catch (err) {
      console.error('构建失败：', err.message);
    }
  }, 180);
});

let assetTimer = null;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }
    return serveStatic(req, res, url);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('服务器内部错误');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`
✿ 纸间 已启动

   网站预览   http://localhost:${PORT}
   写作台     http://localhost:${PORT}/admin

   按 Ctrl + C 停止服务
`);
});
