(() => {
  // 夜间模式切换
  const themeToggle = document.getElementById('theme-toggle');
  const rootEl = document.documentElement;
  let themeChangeHook = null;
  const syncThemeBtn = () => {
    if (!themeToggle) return;
    const dark = rootEl.dataset.theme === 'dark';
    const label = dark ? '切换到日间模式' : '切换到夜间模式';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
  };
  if (themeToggle) {
    syncThemeBtn();
    themeToggle.addEventListener('click', () => {
      const dark = rootEl.dataset.theme !== 'dark';
      if (dark) rootEl.dataset.theme = 'dark';
      else delete rootEl.dataset.theme;
      try {
        localStorage.setItem('zhijian_theme', dark ? 'dark' : 'light');
      } catch {}
      syncThemeBtn();
      if (themeChangeHook) themeChangeHook();
    });
  }

  // 评论区（Giscus，后台填好配置后自动加载）
  const giscusBox = document.getElementById('giscus-container');
  if (giscusBox) {
    const giscusTheme = () => (rootEl.dataset.theme === 'dark' ? 'dark' : 'light');
    const syncGiscusTheme = () => {
      const frame = document.querySelector('iframe.giscus-frame');
      if (!frame) return;
      frame.contentWindow.postMessage(
        { giscus: { setConfig: { theme: giscusTheme() } } },
        'https://giscus.app'
      );
    };
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-repo', giscusBox.dataset.repo || '');
    script.setAttribute('data-repo-id', giscusBox.dataset.repoId || '');
    script.setAttribute('data-category', giscusBox.dataset.category || 'Announcements');
    script.setAttribute('data-category-id', giscusBox.dataset.categoryId || '');
    script.setAttribute('data-mapping', 'pathname');
    script.setAttribute('data-strict', '0');
    script.setAttribute('data-reactions-enabled', '1');
    script.setAttribute('data-emit-metadata', '0');
    script.setAttribute('data-input-position', 'top');
    script.setAttribute('data-theme', giscusTheme());
    script.setAttribute('data-lang', 'zh-CN');
    script.setAttribute('data-loading', 'lazy');
    giscusBox.appendChild(script);
    const frameObserver = new MutationObserver(() => {
      const iframe = giscusBox.querySelector('iframe.giscus-frame');
      if (iframe && !iframe.dataset.themeSynced) {
        iframe.dataset.themeSynced = '1';
        iframe.addEventListener('load', syncGiscusTheme, { once: true });
        syncGiscusTheme();
      }
    });
    frameObserver.observe(giscusBox, { childList: true, subtree: true });
    themeChangeHook = syncGiscusTheme;
  }

  // 顶部导航滚动阴影
  const header = document.querySelector('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // 移动端菜单
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    });
    document.addEventListener('click', (e) => {
      if (!nav.contains(e.target) && !toggle.contains(e.target)) {
        nav.classList.remove('is-open');
        toggle.classList.remove('is-open');
      }
    });
  }

  // 首页搜索过滤
  const searchInput = document.getElementById('search-input');
  const grid = document.getElementById('post-grid');
  const emptyHint = document.getElementById('empty-hint');
  if (searchInput && grid) {
    const cards = Array.from(grid.querySelectorAll('.post-card'));
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      let visible = 0;
      cards.forEach((card) => {
        const haystack = card.dataset.search || '';
        const match = !q || haystack.includes(q);
        card.classList.toggle('is-hidden', !match);
        if (match) visible++;
      });
      if (emptyHint) emptyHint.hidden = visible > 0;
    });
  }

  // 阅读进度条
  const progressBar = document.getElementById('reading-bar');
  const articleBody = document.getElementById('article-body');
  if (progressBar && articleBody) {
    const update = () => {
      const rect = articleBody.getBoundingClientRect();
      const total = rect.height - window.innerHeight + 260;
      const scrolled = Math.min(Math.max(-rect.top + 220, 0), Math.max(total, 1));
      const ratio = total > 0 ? scrolled / total : 0;
      progressBar.style.width = `${Math.min(Math.max(ratio, 0), 1) * 100}%`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
  }

  // 目录高亮
  const tocLinks = Array.from(document.querySelectorAll('.toc a'));
  if (tocLinks.length > 0) {
    const headings = tocLinks
      .map((a) => {
        const id = decodeURIComponent(a.getAttribute('href').slice(1));
        const el = document.getElementById(id);
        return el ? { el, link: a } : null;
      })
      .filter(Boolean);

    const highlight = () => {
      const offset = 120;
      let current = headings[0];
      for (const item of headings) {
        if (item.el.getBoundingClientRect().top <= offset) current = item;
        else break;
      }
      tocLinks.forEach((a) => a.classList.remove('is-active'));
      if (current) current.link.classList.add('is-active');
    };
    highlight();
    window.addEventListener('scroll', highlight, { passive: true });
  }

  // 相册灯箱
  const lightboxLinks = Array.from(document.querySelectorAll('[data-lightbox]'));
  if (lightboxLinks.length > 0) {
    const items = lightboxLinks.map((a) => ({
      src: a.getAttribute('href'),
      caption: a.dataset.caption || '',
    }));
    const overlay = document.createElement('div');
    overlay.className = 'lightbox';
    overlay.innerHTML = `
      <button class="lightbox-btn lightbox-close" aria-label="关闭">✕</button>
      <button class="lightbox-btn lightbox-prev" aria-label="上一张">‹</button>
      <div class="lightbox-inner"><img alt=""><p class="lightbox-caption"></p></div>
      <button class="lightbox-btn lightbox-next" aria-label="下一张">›</button>`;
    document.body.appendChild(overlay);
    const img = overlay.querySelector('img');
    const cap = overlay.querySelector('.lightbox-caption');
    let index = 0;
    const show = (i) => {
      index = (i + items.length) % items.length;
      img.src = items[index].src;
      img.alt = items[index].caption || '照片';
      cap.textContent = items[index].caption || '';
    };
    const open = (i) => {
      show(i);
      overlay.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    };
    const close = () => {
      overlay.classList.remove('is-open');
      document.body.style.overflow = '';
    };
    lightboxLinks.forEach((a, i) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        open(i);
      })
    );
    overlay.querySelector('.lightbox-close').addEventListener('click', close);
    overlay.querySelector('.lightbox-prev').addEventListener('click', (e) => {
      e.stopPropagation();
      show(index - 1);
    });
    overlay.querySelector('.lightbox-next').addEventListener('click', (e) => {
      e.stopPropagation();
      show(index + 1);
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', (e) => {
      if (!overlay.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
  }

  // 首页侧边栏日历
  const calendarWidget = document.querySelector('.widget-calendar');
  if (calendarWidget) {
    const gridEl = calendarWidget.querySelector('.calendar-grid');
    const titleEl = calendarWidget.querySelector('.cal-title');
    const postDates = new Set(
      (calendarWidget.dataset.postDates || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const now = new Date();
    let viewYear = now.getFullYear();
    let viewMonth = now.getMonth();
    const pad2 = (n) => String(n).padStart(2, '0');
    const renderCalendar = () => {
      titleEl.textContent = `${viewYear} 年 ${viewMonth + 1} 月`;
      const firstDay = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const todayKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
      let html = '';
      for (let i = 0; i < firstDay; i++) html += '<span class="cal-cell is-empty"></span>';
      for (let d = 1; d <= daysInMonth; d++) {
        const key = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`;
        const cls = ['cal-cell'];
        if (key === todayKey) cls.push('is-today');
        if (postDates.has(key)) cls.push('has-post');
        html += `<span class="${cls.join(' ')}" title="${postDates.has(key) ? '这一天发布了文章' : key}">${d}</span>`;
      }
      gridEl.innerHTML = html;
    };
    calendarWidget.querySelectorAll('.cal-nav').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewMonth += Number(btn.dataset.cal);
        if (viewMonth < 0) {
          viewMonth = 11;
          viewYear -= 1;
        } else if (viewMonth > 11) {
          viewMonth = 0;
          viewYear += 1;
        }
        renderCalendar();
      });
    });
    renderCalendar();
  }

  // 点击特效：涟漪 + 小圆点
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const x = e.clientX;
        const y = e.clientY;

        const ripple = document.createElement('span');
        ripple.className = 'click-ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        document.body.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove(), { once: true });

        const colors = ['var(--accent)', 'var(--coral)', 'var(--accent)'];
        for (let i = 0; i < 6; i++) {
          const dot = document.createElement('span');
          dot.className = 'click-dot';
          const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
          const dist = 16 + Math.random() * 16;
          dot.style.left = `${x}px`;
          dot.style.top = `${y}px`;
          dot.style.background = colors[i % colors.length];
          dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
          dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
          document.body.appendChild(dot);
          dot.addEventListener('animationend', () => dot.remove(), { once: true });
        }
      },
      { passive: true }
    );
  }
})();
