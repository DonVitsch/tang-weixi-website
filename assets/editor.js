/* ============================================================
   TWEditor —— 类 Notion 的可视化编辑器
   -------------------------------------------------------------
   会的事情：
     · 输入 /  唤出块菜单（标题、列表、引用、代码、图片、标注…）
     · 选中文字浮出格式工具条（加粗、斜体、高亮、链接…）
     · Markdown 简写：# 空格变标题、- 空格变列表、> 空格变引用、``` 变代码块
     · 粘贴网页内容自动清洗成干净格式
     · 图片拖进来 / 粘贴 / 选择文件，自动上传到 uploads/
     · 所见即所得：编辑时的排版和读者看到的完全一致
   用法：TWEditor.create(元素, { upload, onChange })
   ============================================================ */
window.TWEditor = (function () {
  'use strict';

  /* --------------------------- 块菜单（斜杠命令） --------------------------- */
  const BLOCKS = [
    { group: '基础', key: 'p',    label: '正文',     desc: '普通段落',              kw: 'zhengwen text p 正文 段落', icon: '¶' },
    { group: '基础', key: 'h1',   label: '大标题',   desc: '一级标题',              kw: 'h1 biaoti 大标题 一级',   icon: 'H₁' },
    { group: '基础', key: 'h2',   label: '中标题',   desc: '二级标题（会进目录）',   kw: 'h2 biaoti 中标题 二级',   icon: 'H₂' },
    { group: '基础', key: 'h3',   label: '小标题',   desc: '三级标题（会进目录）',   kw: 'h3 biaoti 小标题 三级',   icon: 'H₃' },
    { group: '基础', key: 'quote',label: '引用',     desc: '引述别人的话',           kw: 'quote yinyong 引用 引述', icon: '❝' },
    { group: '基础', key: 'callout', label: '标注框', desc: '带图标的重点提示框',    kw: 'callout biaozhu 标注 提示 重点', icon: '💡' },
    { group: '基础', key: 'hr',   label: '分割线',   desc: '一条横线',              kw: 'hr line fengexian 分割线 横线', icon: '—' },
    { group: '列表', key: 'ul',   label: '无序列表', desc: '圆点列表',              kw: 'ul list liebiao 列表 无序 圆点', icon: '•' },
    { group: '列表', key: 'ol',   label: '有序列表', desc: '1. 2. 3. 编号列表',      kw: 'ol list liebiao 列表 有序 数字', icon: '1.' },
    { group: '列表', key: 'todo', label: '待办清单', desc: '可勾选的任务项',         kw: 'todo task daiban 待办 清单 勾选', icon: '☑' },
    { group: '列表', key: 'toggle', label: '折叠列表', desc: '点击展开 / 收起的内容', kw: 'toggle zhedie 折叠 收起 展开 details', icon: '▸' },
    { group: '媒体与数据', key: 'image',label: '图片',   desc: '上传一张图片',        kw: 'image img tupian 图片 照片 插图', icon: '🖼' },
    { group: '媒体与数据', key: 'pre',  label: '代码块', desc: '等宽字体代码',        kw: 'code daima 代码 pre', icon: '‹›' },
    { group: '媒体与数据', key: 'table',label: '表格',   desc: '三行三列表格',        kw: 'table biaoge 表格', icon: '⊞' },
    { group: '媒体与数据', key: 'chart', label: '条形图', desc: '填数据，发布后变成可视化图表', kw: 'chart tubiao 图表 条形图 可视化 数据', icon: '📊' },
    { group: '媒体与数据', key: 'datatable', label: '数据表', desc: '读者可以点表头排序的表格', kw: 'database shujubiao 数据表 数据库 排序', icon: '🗃' },
    { group: '媒体与数据', key: 'bookmark', label: '链接卡片', desc: '把网址变成一张醒目卡片', kw: 'bookmark link lianjie 链接 卡片 书签 网址', icon: '🔖' },
    { group: '插入', key: 'toc',  label: '文章目录', desc: '按文中标题自动生成的目录', kw: 'toc mulu 目录 大纲', icon: '📑' },
    { group: '插入', key: 'emoji', label: '表情符号', desc: '打开表情面板挑一个',     kw: 'emoji biaoqing 表情 符号 emoji', icon: '😀' },
    { group: '插入', key: 'date', label: '今天的日期', desc: '插入一枚日期标签',      kw: 'date riqi 日期 今天 时间', icon: '📅' },
    { group: '插入', key: 'mention', label: '提及文章', desc: '链接到站内的另一篇文章', kw: 'mention tiji 提及 引用文章 站内 链接', icon: '＠' },
  ];

  const CALLOUT_EMOJIS = ['💡', '⚠️', '✅', '📌', '🔥', '❗', '📖', '🎯'];

  /* ------------------------------ 通用小工具 ------------------------------ */
  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function placeCaret(node, atEnd) {
    const sel = window.getSelection();
    const range = document.createRange();
    if (!node) return;
    range.selectNodeContents(node);
    range.collapse(!atEnd);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function swapTag(node, tag) {
    const n = el(tag);
    n.innerHTML = node.innerHTML;
    node.parentNode.replaceChild(n, node);
    return n;
  }

  /* --------------------------- HTML 清洗（公共） --------------------------- */
  const ALLOWED = {
    P: [], BR: [], H1: [], H2: [], H3: [], H4: [], H5: [], H6: [],
    UL: [], OL: [], LI: [], BLOCKQUOTE: [], PRE: ['data-lang'], CODE: [],
    STRONG: [], B: [], EM: [], I: [], U: [], S: [], STRIKE: [], DEL: [], MARK: [],
    A: ['href', 'target', 'rel'], IMG: ['src', 'alt', 'loading', 'referrerpolicy'], FIGURE: [], FIGCAPTION: [], HR: [],
    TABLE: [], THEAD: [], TBODY: [], TR: [], TH: [], TD: [], SPAN: [], DIV: [],
    DETAILS: ['open'], SUMMARY: [],           // 折叠列表
    INPUT: ['type', 'checked', 'disabled'],   // 只为待办清单的勾选框留的口子
  };

  // 编辑器自己产出的结构性 class，从别处复制回来时要保住
  const OWN_CLASSES = [
    'callout', 'callout-emoji', 'callout-body', 'todo', 'todo-text', 'done',
    'article-toc', 'chart-data', 'data-table', 'mention',
    'bookmark', 'bm-title', 'bm-url', 'bm-desc', 'bm-body', 'bm-img', 'bm-meta',
    // 字体
    'f-serif', 'f-mono', 'f-kai',
    // 文字颜色
    'tc-red', 'tc-orange', 'tc-green', 'tc-blue', 'tc-purple', 'tc-gray',
    // 高亮颜色
    'hl-yellow', 'hl-green', 'hl-blue', 'hl-pink', 'hl-orange',
  ];

  function ownClassOf(node) {
    const kept = (node.getAttribute('class') || '').split(/\s+/).filter((c) => OWN_CLASSES.indexOf(c) !== -1);
    return kept.length ? kept.join(' ') : '';
  }

  /** 把任意外部 HTML 洗成干净、统一的结构 */
  function sanitize(html) {
    const box = el('div');
    box.innerHTML = html;

    // 1) 整块删掉不要的东西（勾选框除外 —— 待办清单要用）
    box.querySelectorAll('script, style, noscript, iframe, svg, video, audio, form, button, nav, header, footer, aside')
      .forEach((n) => n.remove());
    box.querySelectorAll('input').forEach((n) => {
      if ((n.getAttribute('type') || '').toLowerCase() !== 'checkbox') n.remove();
    });
    // 注释节点也清掉
    [...box.querySelectorAll('*')].concat(box).forEach((n) => {
      [...n.childNodes].forEach((c) => { if (c.nodeType === 8) c.remove(); });
    });

    // 2) 反复给不认识的标签"脱壳"，直到全树只剩白名单标签。
    //    必须循环 —— 脱壳会把里层元素提到外层，那些新提上来的也得再查一遍。
    for (let i = 0; i < 20; i++) {
      const unknown = [...box.querySelectorAll('*')].filter((n) => !ALLOWED[n.tagName]);
      if (!unknown.length) break;
      unknown.forEach((n) => {
        while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n);
        n.remove();
      });
    }

    // 3) 全树剥属性 —— 一个都不放过（我们自己的结构 class 除外）
    box.querySelectorAll('*').forEach((n) => {
      const keep = ALLOWED[n.tagName] || [];
      const own = ownClassOf(n);
      [...n.attributes].forEach((attr) => {
        if (keep.indexOf(attr.name) === -1) n.removeAttribute(attr.name);
      });
      if (own) n.setAttribute('class', own);   // 只保住我们自己的结构 class
    });

    // 4) 标签归一化
    box.querySelectorAll('h4,h5,h6').forEach((h) => swapTag(h, 'h3'));
    box.querySelectorAll('b').forEach((n) => swapTag(n, 'strong'));
    box.querySelectorAll('i').forEach((n) => swapTag(n, 'em'));
    box.querySelectorAll('strike, del').forEach((n) => swapTag(n, 's'));
    box.querySelectorAll('span').forEach((n) => {
      if (ownClassOf(n)) return;                                     // 标注框的图标要留着
      while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n);
      n.remove();
    });
    box.querySelectorAll('div').forEach((n) => {
      if (ownClassOf(n)) return;                                     // 标注框 / 待办项要留着
      if (n.querySelector('p,h1,h2,h3,ul,ol,pre,blockquote,figure,table')) {
        while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n);
        n.remove();
      } else swapTag(n, 'p');
    });
    box.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (!/^(https?:|data:image\/|uploads\/|\.\/)/i.test(src)) { img.remove(); return; }
      // 正文配图包进 figure；链接卡片缩略图留在原地
      if (img.closest('figure') || img.closest('a.bookmark') || img.classList.contains('bm-img')) return;
      const f = el('figure');
      img.parentNode.insertBefore(f, img);
      f.appendChild(img);
      f.appendChild(el('figcaption'));
    });
    box.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!/^(https?:|mailto:|#|\/)/i.test(href)) a.removeAttribute('href');
      else { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer'); }
    });
    box.querySelectorAll('p').forEach((p) => {
      if (!p.textContent.trim() && !p.querySelector('img')) p.remove();
    });

    return box.innerHTML;
  }

  /* ================================ 主体 ================================ */
  function create(root, opts) {
    opts = opts || {};
    const upload = opts.upload || (() => Promise.reject(new Error('未配置上传功能')));
    const onChange = opts.onChange || function () {};

    root.setAttribute('contenteditable', 'true');
    root.setAttribute('spellcheck', 'false');
    root.classList.add('tw-editor', 'prose');

    if (!root.innerHTML.trim()) root.innerHTML = '<p><br></p>';

    /* ---------------------------- 定位与块查询 ---------------------------- */
    function currentBlock() {
      const sel = window.getSelection();
      if (!sel.rangeCount) return null;
      let n = sel.getRangeAt(0).startContainer;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n.parentNode !== root) n = n.parentNode;
      return n && n !== root ? n : null;
    }

    function closestTag(tagName) {
      const sel = window.getSelection();
      if (!sel.rangeCount) return null;
      let n = sel.getRangeAt(0).startContainer;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n !== root) {
        if (n.tagName === tagName) return n;
        n = n.parentNode;
      }
      return null;
    }

    function replaceBlock(oldBlock, newBlock) {
      if (!oldBlock || !oldBlock.parentNode) {
        root.appendChild(newBlock);
      } else {
        oldBlock.parentNode.replaceChild(newBlock, oldBlock);
      }
      return newBlock;
    }

    function insertAfter(block, node) {
      if (block && block.nextSibling) root.insertBefore(node, block.nextSibling);
      else root.appendChild(node);
      return node;
    }

    function ensureTrailingParagraph() {
      const last = root.lastElementChild;
      if (!last || ['HR', 'FIGURE', 'PRE', 'TABLE', 'DETAILS', 'A'].indexOf(last.tagName) !== -1 ||
          last.classList.contains('callout') || last.classList.contains('article-toc')) {
        root.appendChild(el('p', '', '<br>'));
      }
    }

    /* ------------------------------ 应用块类型 ------------------------------ */
    function applyBlock(key, keepText, fromTextBlock) {
      const textBlock = (fromTextBlock && root.contains(fromTextBlock)) ? fromTextBlock : caretTextBlock();
      let block = topLevelBlock(textBlock) || currentBlock();
      // 在表格/代码块/折叠块内部触发时，不要把整张表换成标题——插到它后面
      const atomic = !!(block && /^(TABLE|PRE|DETAILS)$/.test(block.tagName));
      let text = '';
      if (keepText !== false) {
        if (textBlock && !atomic) text = textBlock.textContent || '';
        else if (block && !atomic) text = block.textContent || '';
        if (text === '　') text = ''; // 表格占位空白
      }

      function putBlock(node, focus) {
        if (atomic) insertAfter(block, node);
        else replaceBlock(block, node);
        placeCaret(focus || node, true);
      }

      switch (key) {
        case 'p':
        case 'h1':
        case 'h2':
        case 'h3': {
          const n = el(key, '', text ? escapeText(text) : '<br>');
          putBlock(n, n);
          break;
        }
        case 'quote': {
          const n = el('blockquote', '', '<p>' + (text ? escapeText(text) : '<br>') + '</p>');
          putBlock(n, n.firstElementChild);
          break;
        }
        case 'ul':
        case 'ol': {
          const list = el(key === 'ul' ? 'ul' : 'ol');
          const li = el('li', '', text ? escapeText(text) : '<br>');
          list.appendChild(li);
          putBlock(list, li);
          break;
        }
        case 'todo': {
          const n = todoNode(text);
          putBlock(n, n.querySelector('.todo-text'));
          break;
        }
        case 'callout': {
          const n = calloutNode('💡', text);
          putBlock(n, n.querySelector('.callout-body'));
          break;
        }
        case 'pre': {
          const pre = el('pre');
          pre.setAttribute('data-lang', '');
          const code = el('code', '', text ? escapeText(text) : '');
          pre.appendChild(code);
          addLangBar(pre);
          putBlock(pre, code);
          break;
        }
        case 'hr': {
          const hr = el('hr');
          putBlock(hr, hr);
          const p = insertAfter(hr, el('p', '', '<br>'));
          placeCaret(p, true);
          break;
        }
        case 'table': {
          const t = el('table', '',
            '<thead><tr><th>标题一</th><th>标题二</th><th>标题三</th></tr></thead>' +
            '<tbody><tr><td>　</td><td>　</td><td>　</td></tr><tr><td>　</td><td>　</td><td>　</td></tr></tbody>');
          putBlock(t, t.querySelector('th'));
          insertAfter(t, el('p', '', '<br>'));
          break;
        }
        case 'image': {
          pickImage();
          break;
        }
        case 'toggle': {
          const d = el('details', '', '<summary>点我展开</summary><p><br></p>');
          d.setAttribute('open', '');
          putBlock(d, d.querySelector('summary'));
          break;
        }
        case 'chart': {
          const t = el('table', 'chart-data',
            '<thead><tr><th>项目</th><th>数值</th></tr></thead>' +
            '<tbody><tr><td>示例 A</td><td>80</td></tr><tr><td>示例 B</td><td>55</td></tr><tr><td>示例 C</td><td>30</td></tr></tbody>');
          putBlock(t, t.querySelector('td'));
          insertAfter(t, el('p', '', '<br>'));
          break;
        }
        case 'datatable': {
          const t = el('table', 'data-table',
            '<thead><tr><th>名称</th><th>数量</th><th>备注</th></tr></thead>' +
            '<tbody><tr><td>　</td><td>　</td><td>　</td></tr><tr><td>　</td><td>　</td><td>　</td></tr></tbody>');
          putBlock(t, t.querySelector('th'));
          insertAfter(t, el('p', '', '<br>'));
          break;
        }
        case 'toc': {
          const n = el('div', 'article-toc');
          putBlock(n, n);
          const p = insertAfter(n, el('p', '', '<br>'));
          placeCaret(p, true);
          break;
        }
        case 'bookmark': {
          const url = window.prompt('要做成卡片的网址：', 'https://');
          if (!url || !/^https?:\/\//i.test(url.trim())) break;
          const u = url.trim();
          let host = u;
          try { host = new URL(u).hostname.replace(/^www\./, ''); } catch (err) { /* 保底用原文 */ }
          const a = el('a', 'bookmark');
          a.href = u;
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
          a.setAttribute('contenteditable', 'false');
          a.innerHTML =
            '<span class="bm-body">' +
              '<span class="bm-title">加载中…</span>' +
              '<span class="bm-url">' + escapeText(host) + '</span>' +
            '</span>';
          if (atomic || (block && block.textContent && block.textContent.trim())) insertAfter(block, a);
          else if (block) replaceBlock(block, a);
          else root.appendChild(a);
          const p = insertAfter(a, el('p', '', '<br>'));
          placeCaret(p, true);
          // 异步抓取网页标题、描述、封面图（必须带上后台 token，否则会被 401）
          const token = localStorage.getItem('tw-admin-token') || '';
          fetch('/api/og', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
            body: JSON.stringify({ url: u }),
          })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              if (res.ok && res.meta) {
                var title = res.meta.title || host;
                var desc = res.meta.description || '';
                var image = res.meta.image || '';
                a.innerHTML =
                  (image ? '<img class="bm-img" src="' + escapeText(image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') +
                  '<span class="bm-body">' +
                    '<span class="bm-title">' + escapeText(title) + '</span>' +
                    (desc ? '<span class="bm-desc">' + escapeText(desc) + '</span>' : '') +
                    '<span class="bm-url">' + escapeText(host) + '</span>' +
                  '</span>';
                changed();
              } else {
                var t = a.querySelector('.bm-title');
                if (t) t.textContent = host;
                changed();
              }
            })
            .catch(function () {
              var t = a.querySelector('.bm-title');
              if (t) t.textContent = host;
              changed();
            });
          break;
        }
        case 'date': {
          const d = new Date();
          const label = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
          document.execCommand('insertHTML', false,
            '<span class="mention" contenteditable="false">📅 ' + label + '</span>&nbsp;');
          break;
        }
        case 'emoji': {
          openEmojiPanel();
          break;
        }
        case 'mention': {
          openMentionPanel();
          break;
        }
      }
      ensureTrailingParagraph();
      changed();
    }

    function escapeText(s) {
      return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) || '<br>';
    }

    const PRE_LANGS = ['javascript','typescript','python','css','html','json','bash','sql','go','rust','java','c','cpp','yaml','markdown','shell','php','ruby','kotlin','swift'];
    function addLangBar(pre) {
      if (pre.querySelector('.pre-lang-bar')) return;
      const lang = pre.getAttribute('data-lang') || '';
      const bar = el('div', 'pre-lang-bar');
      bar.setAttribute('contenteditable', 'false');
      bar.innerHTML = '<select class="pre-lang-select" contenteditable="false">' +
        '<option value="">纯文本</option>' +
        PRE_LANGS.map((l) => '<option value="' + l + '"' + (l === lang ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select>';
      bar.querySelector('select').addEventListener('change', function () {
        pre.setAttribute('data-lang', this.value);
        changed();
      });
      pre.appendChild(bar);
    }

    function todoNode(text) {
      const n = el('div', 'todo');
      n.innerHTML = '<input type="checkbox" contenteditable="false"><span class="todo-text">' + (text ? escapeText(text) : '<br>') + '</span>';
      return n;
    }

    function calloutNode(emoji, text) {
      const n = el('div', 'callout');
      n.innerHTML =
        '<span class="callout-emoji" contenteditable="false" title="点一下换图标">' + emoji + '</span>' +
        '<div class="callout-body">' + (text ? escapeText(text) : '<br>') + '</div>';
      return n;
    }

    /* ------------------------------ 图片处理 ------------------------------ */
    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.multiple = true;
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    fileInput.addEventListener('change', () => {
      const files = [...fileInput.files];
      fileInput.value = '';
      files.forEach(insertImageFile);
    });

    function pickImage() { fileInput.click(); }

    function figureNode(url, caption, width = '100%', height = '') {
      const f = el('figure');
      f.innerHTML =
        '<img src="' + url + '" alt="" contenteditable="false" style="max-width:100%;height:auto;" data-original-width="' + width + '">' +
        '<figcaption data-placeholder="加一句图片说明（可留空）">' + (caption || '') + '</figcaption>' +
        '<button class="image-size-btn" contenteditable="false" title="设置图片尺寸">⚙️</button>';
      return f;
    }

    function insertImageFile(file) {
      if (!file || !/^image\//.test(file.type)) return;
      const block = currentBlock() || root.lastElementChild;
      const holder = el('figure', 'uploading', '<div class="upload-ph">图片上传中…</div>');
      if (block && block.textContent.trim() === '') replaceBlock(block, holder);
      else insertAfter(block, holder);

      upload(file)
        .then((url) => {
          const f = figureNode(url, '', '100%');
          replaceBlock(holder, f);
          const p = insertAfter(f, el('p', '', '<br>'));
          placeCaret(p, true);
          changed();
        })
        .catch((e) => {
          holder.className = 'upload-error';
          holder.innerHTML = '<div class="upload-ph">上传失败：' + (e.message || e) + '</div>';
        });
    }

    /* ------------------------------ 粘贴处理 ------------------------------ */
    root.addEventListener('paste', (e) => {
      const dt = e.clipboardData;
      if (!dt) return;

      // 1) 剪贴板里有图片 → 直接上传
      const imgItem = [...(dt.items || [])].find((it) => it.type && it.type.indexOf('image') === 0);
      if (imgItem) {
        e.preventDefault();
        insertImageFile(imgItem.getAsFile());
        return;
      }

      const html = dt.getData('text/html');
      const text = dt.getData('text/plain');

      // 2) 选中文字时粘贴网址 → 变成超链接
      const sel = window.getSelection();
      if (text && /^https?:\/\/\S+$/i.test(text.trim()) && sel && !sel.isCollapsed) {
        e.preventDefault();
        document.execCommand('createLink', false, text.trim());
        const a = closestTag('A');
        if (a) { a.target = '_blank'; a.rel = 'noopener'; }
        changed();
        return;
      }

      e.preventDefault();
      if (html) {
        document.execCommand('insertHTML', false, sanitize(html));
      } else if (text) {
        // 纯文本按空行分段
        const parts = text.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
        const out = parts.map((p) => '<p>' + escapeText(p).replace(/\n/g, '<br>') + '</p>').join('');
        document.execCommand('insertHTML', false, out || '<p><br></p>');
      }
      ensureTrailingParagraph();
      changed();
      if (opts.onPasteRemoteImages) opts.onPasteRemoteImages(root);
    });

    /* -------------------------- 拖拽图片进来 -------------------------- */
    root.addEventListener('dragover', (e) => {
      if (e.dataTransfer && [...e.dataTransfer.types].indexOf('Files') !== -1) {
        e.preventDefault();
        root.classList.add('drag-over');
      }
    });
    root.addEventListener('dragleave', () => root.classList.remove('drag-over'));
    root.addEventListener('drop', (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      root.classList.remove('drag-over');
      [...e.dataTransfer.files].forEach(insertImageFile);
    });

    /* ============================ 斜杠命令菜单 ============================ */
    const menu = el('div', 'tw-slash');
    menu.hidden = true;
    document.body.appendChild(menu);
    let menuOpen = false, menuIndex = 0, menuItems = [], slashAnchor = null;

    /** 光标所在的「可输入小块」（p/h/li/td/th/callout-body…），不要用顶层 table/ul */
    function caretTextBlock() {
      const sel = window.getSelection();
      if (!sel.rangeCount) return null;
      let n = sel.anchorNode || sel.getRangeAt(0).startContainer;
      if (!n) return null;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n !== root) {
        if (n.nodeType === 1) {
          const tag = n.tagName;
          if (/^(P|H[1-6]|LI|TD|TH|FIGCAPTION|SUMMARY)$/.test(tag)) return n;
          if (n.classList && (n.classList.contains('callout-body') || n.classList.contains('todo-text'))) return n;
        }
        n = n.parentNode;
      }
      return currentBlock();
    }

    /** 当前小块内、光标之前的文本（用来判断刚打的 /） */
    function textBeforeCaretIn(block) {
      const sel = window.getSelection();
      if (!sel.rangeCount || !block) return '';
      try {
        const endNode = sel.anchorNode || sel.getRangeAt(0).startContainer;
        const endOff = sel.anchorOffset != null ? sel.anchorOffset : sel.getRangeAt(0).startOffset;
        // 选区若不在 block 内，退回整块文本
        if (!block.contains(endNode) && block !== endNode) return block.textContent || '';
        const r = document.createRange();
        r.selectNodeContents(block);
        r.setEnd(endNode, endOff);
        return r.toString();
      } catch (err) {
        return block.textContent || '';
      }
    }

    /** 是否应该弹出斜杠菜单；返回锚定小块或 null */
    function slashMenuAnchor() {
      if (closestTag('PRE')) return null;
      const block = caretTextBlock();
      if (!block) return null;
      // 兼容半角 / 与全角 ／
      const before = (textBeforeCaretIn(block) || '').replace(/／/g, '/');
      const all = ((block.textContent || '')).replace(/／/g, '/');
      // 光标前以 / 结尾（刚打出斜杠）
      if (before.endsWith('/')) return block;
      // 光标前是 /xxx 查询中
      const at = before.lastIndexOf('/');
      if (at !== -1) {
        const head = before.slice(0, at);
        const tail = before.slice(at + 1);
        // / 在行首或空白后；查询串不含空格
        if ((head === '' || /[\s\u3000]$/.test(head)) && !/\s/.test(tail)) return block;
      }
      // 整块以 / 结尾
      if (all === '/' || /(^|[\s\u3000])\/$/.test(all)) return block;
      return null;
    }

    function openMenu(anchor) {
      const a = anchor || slashMenuAnchor() || caretTextBlock() || currentBlock();
      if (!a) return;
      menuOpen = true;
      menuIndex = 0;
      slashAnchor = a;
      // 先显示再渲染，确保能量到尺寸、避免 hidden 状态量高为 0
      menu.hidden = false;
      menu.style.display = 'block';
      const before = textBeforeCaretIn(a);
      const at = before.lastIndexOf('/');
      const q = at === -1 ? '' : before.slice(at + 1);
      renderMenu(q);
      // 下一帧定位，避免首次 offsetHeight 仍为 0
      positionMenu();
      requestAnimationFrame(() => { if (menuOpen) positionMenu(); });
    }

    function closeMenu() {
      menuOpen = false;
      menu.hidden = true;
      menu.style.display = '';
      slashAnchor = null;
    }

    /** 从内层节点爬到编辑器的直接子块（applyBlock 要换的就是它） */
    function topLevelBlock(node) {
      let n = node;
      while (n && n.parentNode !== root) n = n.parentNode;
      return n && n.parentNode === root ? n : null;
    }

    function renderMenu(query) {
      const q = query.toLowerCase().trim();
      menuItems = BLOCKS.filter((b) =>
        !q || b.label.indexOf(q) !== -1 || b.kw.toLowerCase().indexOf(q) !== -1
      );
      if (!menuItems.length) { closeMenu(); return; }
      if (menuIndex >= menuItems.length) menuIndex = 0;

      // 按分组渲染；组标题只是视觉分隔，键盘导航照旧走扁平列表
      let html = '<div class="tw-slash-hint">选择要插入的内容 · ↑↓ 选择 · 回车确认 · Esc 取消</div>';
      let lastGroup = null;
      menuItems.forEach((b, i) => {
        if (b.group !== lastGroup) {
          html += `<div class="tw-slash-group">${b.group}</div>`;
          lastGroup = b.group;
        }
        html += `<div class="tw-slash-item${i === menuIndex ? ' active' : ''}" data-key="${b.key}">
             <span class="tw-slash-icon">${b.icon}</span>
             <span class="tw-slash-text"><b>${b.label}</b><small>${b.desc}</small></span>
           </div>`;
      });
      menu.innerHTML = html;

      menu.querySelectorAll('.tw-slash-item').forEach((item, i) => {
        item.addEventListener('mouseenter', () => { menuIndex = i; highlight(false); });
        item.addEventListener('mousedown', (e) => { e.preventDefault(); chooseMenu(i); });
      });
    }

    /** fromKeyboard 为 true 时把选中项滚进可视区（鼠标悬停时不滚，不然列表会跳） */
    function highlight(fromKeyboard) {
      menu.querySelectorAll('.tw-slash-item').forEach((n, i) => {
        n.classList.toggle('active', i === menuIndex);
        if (fromKeyboard !== false && i === menuIndex && n.scrollIntoView) {
          n.scrollIntoView({ block: 'nearest' });
        }
      });
    }

    function positionMenu() {
      const sel = window.getSelection();
      let rect = null;
      if (sel.rangeCount) {
        rect = sel.getRangeAt(0).getBoundingClientRect();
      }
      if ((!rect || (!rect.height && !rect.width)) && slashAnchor) {
        rect = slashAnchor.getBoundingClientRect();
      }
      if (!rect || (!rect.top && !rect.left && !rect.height && slashAnchor)) {
        rect = slashAnchor ? slashAnchor.getBoundingClientRect() : { top: 120, bottom: 140, left: 120, height: 20, width: 0 };
      }
      const h = menu.offsetHeight || 320;
      const w = menu.offsetWidth || 288;
      const below = window.innerHeight - rect.bottom;
      let left = rect.left;
      if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
      if (left < 8) left = 8;
      let top = below > h + 20 ? rect.bottom + 8 : rect.top - h - 8;
      if (top < 8) top = 8;
      if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
    }

    function chooseMenu(i) {
      const item = menuItems[i];
      if (!item) return;
      // 删掉输入的 "/查询词"（只动光标所在小块，避免误清空整张表）
      const textBlock = slashAnchor || caretTextBlock() || currentBlock();
      if (textBlock && root.contains(textBlock)) {
        const before = textBeforeCaretIn(textBlock);
        const at = before.lastIndexOf('/');
        if (at !== -1) {
          // 保留 / 之前的文字，丢掉 / 及后面的查询词
          const keep = before.slice(0, at);
          const sel = window.getSelection();
          // 用整块重写最稳：小块里本来就是短文本
          if (textBlock.tagName === 'TD' || textBlock.tagName === 'TH') {
            textBlock.textContent = keep || '';
            if (!textBlock.textContent) textBlock.innerHTML = '　';
          } else {
            textBlock.textContent = keep;
            if (!textBlock.textContent) textBlock.innerHTML = '<br>';
          }
          placeCaret(textBlock, true);
        } else {
          // 兜底：按整块 lastIndexOf
          const txt = textBlock.textContent || '';
          const j = txt.lastIndexOf('/');
          if (j !== -1) {
            textBlock.textContent = txt.slice(0, j);
            if (!textBlock.textContent) textBlock.innerHTML = (textBlock.tagName === 'TD' || textBlock.tagName === 'TH') ? '　' : '<br>';
            placeCaret(textBlock, true);
          }
        }
      }
      // applyBlock 需要顶层块；先把 caret 放到正确位置
      const top = topLevelBlock(textBlock) || currentBlock();
      if (top) {
        // 若顶层是 table/ul 等且只是在单元格里插内容，某些 block 类型应插在表格后
        try {
          const sel = window.getSelection();
          if (sel.rangeCount && top && !top.contains(sel.anchorNode) && textBlock) {
            placeCaret(textBlock, true);
          }
        } catch (err) { /* ignore */ }
      }
      closeMenu();
      applyBlock(item.key, undefined, textBlock);
    }

    /* ============================ 表情符号面板 ============================ */
    const EMOJIS = (
      '😀 😄 😁 😅 🤣 😊 😍 🤩 😎 🤔 🤯 😴 🥳 😭 😤 🫠 🙃 😇 ' +
      '👍 👎 👏 🙌 🤝 💪 🙏 ✌️ 🤘 👀 🧠 ❤️ 🧡 💛 💚 💙 💜 💔 ' +
      '✨ ⭐ 🌟 🔥 💥 ⚡ 🌈 ☀️ 🌙 ☁️ ❄️ 🌸 🌱 🍀 🌊 🎉 🎊 🎁 ' +
      '✅ ❌ ⚠️ ❗ ❓ 💡 📌 📍 🔖 🔗 📎 ✏️ 📝 📖 📚 📅 ⏰ 🧭 ' +
      '💻 🖥 ⌨️ 🖱 📱 📷 🎧 🎮 🛠 🔧 ⚙️ 🧪 🚀 ✈️ 🚗 🏠 🏔 🎯 ' +
      '☕ 🍵 🍜 🍞 🍎 🍊 🍋 🍉 🎂 🍫 🐱 🐶 🐼 🦊 🐣 🦄 🐢 🐟 ' +
      '😃 😆 😉 😋 😏 😐 😑 😶 😶‍🌫️ 😒 😓 😔 😕 😖 😗 😘 😙 😚 ' +
      '😛 😜 😝 😞 😟 😠 😡 😢 😣 😥 😦 😧 😨 😩 😪 😫 😬 😮 ' +
      '😯 😰 😱 😲 😳 😵 😷 😸 😹 😺 😻 😼 😽 😾 😿 👋 👌 👐 ' +
      '👑 👒 👓 👔 👕 👖 👗 👘 👙 👚 👛 👜 👝 👞 👟 👠 👡 👢 ' +
      '👣 👤 👥 💕 💖 💗 💘 💝 💞 💟 💠 💢 💣 💤 💦 💧 💨 💩 ' +
      '💫 💬 💭 💮 💯 😂 🤤 🤥 🤦 🤧 🤨 🤪 🤫 🤬 🤭 🤮 🤰 🤱 ' +
      '🤲 🤳 🤴 🤵 🤶 🤷 🤸 🤹 🤺 🤼 🤽 🤾 🤿 🥀 🥁 🥂 🥃 🥄 ' +
      '🥅 🥆 🥇 🥈 🥉 🥊 🥋 🥌 🥍 🥎 🥏 🥐 🥑 🥒 🥓 🥔 🥕 🥖 ' +
      '🥗 🥘 🥙 🥚 🥛 🥜 🥝 🥞 🌑 🌒 🌔 🌕 🌖 🌗 🌘 🌚 🌛 🌜 ' +
      '🌝 🌞 🌠 🌡 🌢 🌣 🌤 🌥 🌦 🌧 🌨 🌩 🌪 🌫 🌬 🌭 🌮 🌯 ' +
      '🌰 🌲 🌳 🌴 🌵 🌶 🌷 🌹 🌺 🌻 🌼 🌽 🌾 🌿 🎀 🎃 🎄 🎅 ' +
      '🎆 🎇 🎈 🎋 🎌 🎍 🎎 🎏 🎐 🎑 🎒 🎓 🎔 🎕 🎖 🎗 🎘 🎙 ' +
      '🎚 🎛 🎜 🎝 🎞 🎟 🎠 🎡 🎢 🎣 🎤 🎥 🎦 🎨 🎩 🎪 🎫 🎬 ' +
      '🎭 🎰 🎱 🎲 🎳 🎴 🎵 🎶 🎷 🎸 🎹 🎺 🎻 🎼 🎽 🎾 🎿 ⛅ ' +
      '⛈ 🌤️ 🌥️ 🌦️ 🌧️ 🌨️ 🌩️ 🌪️ 🌫️ 🌬️ 🌍 🌎 🌏 🌐 🦋 🦅 🦆 🦇 ' +
      '🦈 🦉 🦌 🦍 🦎 🦏 🦑 🦒 🦓 🦔 🦕 🦖 🦗 🦘 🦙 🦚 🦛 🦜 ' +
      '🦝 🦞 🦟 🦠 💰 💱 💲 💳 💴 💵 💶 💷 💸 💹 💺 💼 💽 💾 ' +
      '💿 📀 📁 📂 📃 📄 📆 📇 📈 📉 📊 📋 📏 📐 📑 📒 📓 📔 ' +
      '📕 📗 📘 📙 📛 📜 📞 📟 📠 📡 📢 📣 📤 📥 📦 📧 📨 📩 ' +
      '📪 📫 📬 📭 📮 📯 📲 📳 📴 📵 📶 📸 📹 📺 📻 📼 📽 📾 ' +
      '📿 🗂 🗃 🗄 🗅 🗆 🗇 🗈 🗉 🗊 🗋 🗌 🗍 🗎 🗏 🗐 🗑 🗒 ' +
      '🗓 🗔 🗕 🗖 🗗 🗘 🗙 🗚 🗛 🗜 🗝 🗞 🗟 🗠 🗡 🗢 🗣 🗤 ' +
      '🗥 🗦 🗧 🗨 🗩 🗪 🗫 🗬 🗭 🗮 🗯 🗰 🗱 🗲 🗳 🗴 🗵 🗶 ' +
      '🗷 🗸 🗹 🗺 🔀 🔁 🔂 🔃 🔄 🔅 🔆 🔇 🔈 🔉 🔊 🔋 🔌 🔍 ' +
      '🔎 🔏 🔐 🔑 🔒 🔓 🔔 🔕 🔘 🔙 🔚 🔛 🔜 🔝 🔞 🔟 🔠 🔡 ' +
      '🔢 🔣 🔤 🔦 🔨 🔩 🔪 🔫 🔬 🔮 🔯 🔰 🔱 🔲 🔳 🔴 🔵 🔶 ' +
      '🔷 🔸 🔹 🔺 🔻 🔼 🔽 🕧 🕛 🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 ' +
      '🕙 🕚 🏡 🏢 🏣 🏤 🏥 🏦 🏨 🏩 🏪 🏫 🏬 🏭 🏮 🏯 🏰 🏱 ' +
      '🏲 🏳 🏴 🏵 🏶 🏷 🏸 🏹 🏺 🏻 🏼 🏽 🏾 🏿 🍏 🍐 🍑 🍒 ' +
      '🍓 🍔 🍕 🍖 🍗 🍘 🍙 🍚 🍛 🍝 🍟 🍠 🍡 🍢 🍣 🍤 🍥 🍦 ' +
      '🍧 🍨 🍩 🍪 🍬 🍭 🍮 🍯 🍰 🍱 🍲 🍳 🍴 🍶 🍷 🍸 🍹 🍺 ' +
      '🍻 🍼 🍽 🍾 🍿 🚁 🚂 🚃 🚄 🚅 🚆 🚇 🚈 🚉 🚊 🚋 🚌 🚍 ' +
      '🚎 🚏 🚐 🚑 🚒 🚓 🚔 🚕 🚖 🚘 🚙 🚚 🚛 🚜 🚝 🚞 🚟 🚠 ' +
      '🚡 🚢 🚣 🚤 🚥 🚦 🚧 🚨 🚩 🚪 🚫 🚬 🚭 🚮 🚯 🚰 🚱 🚲 ' +
      '🚳 🚴 🚵 🚶 🚷 🚸 🚹 🚺 🚻 🚼 🚽 🚾 🚿 🛀 🛁 🛂 🛃 🛄 ' +
      '🛅 🛆 🛇 🛈 🛉 🛊 🛋 🛌 🛍 🛎 🛏 🛐 🛑 🛒 🛓 🛔 🛕 🛖 ' +
      '🛗 🛘 🛙 🛚 🛛 🛜 🛝 🛞 🛟 🛡 🛢 🛣 🛤 🛥 🛦 🛧 🛨 🛩 ' +
      '🛪 🛫 🛬 🛰 🛭 🛮 🛯 🛱 🛲 🛳 🛴 🛵 🛶 🛷 🛸 🛹 🛺 🛻 ' +
      '🛼 🛽 🛾 🛿 '
    ).split(/\s+/).filter(Boolean);

    let calloutEmojiTarget = null;
    const emojiPanel = el('div', 'tw-emoji');
    emojiPanel.hidden = true;
    document.body.appendChild(emojiPanel);

    // Feature 11：标注框专用图标选择器（常用 8 个 + 更多）
    const calloutPicker = el('div', 'tw-callout-picker');
    calloutPicker.hidden = true;
    document.body.appendChild(calloutPicker);

    function openCalloutIconPicker(anchor) {
      calloutPicker.innerHTML =
        '<div class="tw-callout-picker-title">选择标注图标</div>' +
        '<div class="tw-callout-picker-grid">' +
          CALLOUT_EMOJIS.map((c) =>
            '<button type="button" class="tw-callout-ico" data-emoji="' + c + '" title="' + c + '">' + c + '</button>'
          ).join('') +
        '</div>' +
        '<button type="button" class="tw-callout-more">更多表情…</button>';
      calloutPicker.hidden = false;
      // 摆到图标旁边
      if (anchor) positionNear(calloutPicker, anchor);
      else positionPanel(calloutPicker);

      calloutPicker.querySelectorAll('.tw-callout-ico').forEach((b) => {
        b.addEventListener('mousedown', (e) => {
          e.preventDefault();
          if (calloutEmojiTarget) {
            calloutEmojiTarget.textContent = b.dataset.emoji;
            calloutEmojiTarget = null;
            changed();
          }
          calloutPicker.hidden = true;
        });
      });
      calloutPicker.querySelector('.tw-callout-more').addEventListener('mousedown', (e) => {
        e.preventDefault();
        calloutPicker.hidden = true;
        openEmojiPanel(); // 复用全量面板，仍写回 calloutEmojiTarget
      });
    }

    function openEmojiPanel() {
      // 用事件委托，避免给几百个按钮各绑一个监听器（之前卡顿的根源）
      emojiPanel.innerHTML =
        '<input type="text" class="emoji-search" placeholder="搜表情…" autocomplete="off">' +
        '<div class="emoji-grid"></div>';
      const grid = emojiPanel.querySelector('.emoji-grid');
      // 用 DocumentFragment 一次性塞进去，比逐个 appendChild 快很多
      const frag = document.createDocumentFragment();
      EMOJIS.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = c;
        b.dataset.emoji = c;
        frag.appendChild(b);
      });
      grid.appendChild(frag);
      emojiPanel.hidden = false;
      // 若是从标注框进来，尽量摆到标注图标旁
      if (calloutEmojiTarget) positionNear(emojiPanel, calloutEmojiTarget);
      else positionPanel(emojiPanel);

      const searchInput = emojiPanel.querySelector('.emoji-search');
      searchInput.focus();
      searchInput.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase();
        grid.querySelectorAll('button').forEach((b) => {
          b.hidden = q && b.dataset.emoji.indexOf(q) === -1;
        });
      });

      // 事件委托：点 grid 里任意按钮都插入对应 emoji
      grid.addEventListener('mousedown', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        e.preventDefault();
        if (calloutEmojiTarget) {
          calloutEmojiTarget.textContent = b.dataset.emoji;
          calloutEmojiTarget = null;
          changed();
          emojiPanel.hidden = true;
          return;
        }
        root.focus();   // 确保 execCommand 作用在编辑器里
        document.execCommand('insertText', false, b.dataset.emoji);
        changed();
        emojiPanel.hidden = true;
      });
    }

    /* ============================ 提及文章面板 ============================ */
    const mentionPanel = el('div', 'tw-mention');
    mentionPanel.hidden = true;
    document.body.appendChild(mentionPanel);

    function openMentionPanel() {
      const list = (opts.articles ? opts.articles() : [])
        .filter((a) => a.status !== 'draft')
        .slice(0, 50);
      if (!list.length) {
        window.alert('还没有已发布的文章可以提及');
        return;
      }
      const row = (a) => `
        <div class="tw-mention-item" data-id="${a.id}" data-title="${escapeText(a.title || '未命名')}">
          <span class="tw-mention-t">${escapeText(a.title || '未命名')}</span>
          <span class="tw-mention-d">${a.date || ''}</span>
        </div>`;
      mentionPanel.innerHTML =
        '<input class="tw-mention-search" placeholder="搜文章标题…">' +
        '<div class="tw-mention-list">' + list.map(row).join('') + '</div>';
      mentionPanel.hidden = false;
      positionPanel(mentionPanel);

      const doInsert = (item) => {
        mentionPanel.hidden = true;
        root.focus();
        document.execCommand('insertHTML', false,
          '<a class="mention" contenteditable="false" href="article.html?id=' + encodeURIComponent(item.dataset.id) + '">📄 ' +
          escapeText(item.dataset.title) + '</a>&nbsp;');
        changed();
      };
      mentionPanel.querySelectorAll('.tw-mention-item').forEach((item) => {
        item.addEventListener('mousedown', (e) => { e.preventDefault(); doInsert(item); });
      });
      const search = mentionPanel.querySelector('.tw-mention-search');
      search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        mentionPanel.querySelectorAll('.tw-mention-item').forEach((item) => {
          item.hidden = q && item.dataset.title.toLowerCase().indexOf(q) === -1;
        });
      });
      search.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { mentionPanel.hidden = true; root.focus(); }
        if (e.key === 'Enter') {
          e.preventDefault();
          const first = [...mentionPanel.querySelectorAll('.tw-mention-item')].find((n) => !n.hidden);
          if (first) doInsert(first);
        }
      });
      setTimeout(() => search.focus(), 0);
    }

    /** 把浮动面板摆到光标附近（放不下就翻到上面，再放不下就贴边） */
    function positionPanel(panel) {
      const sel = window.getSelection();
      let rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
      if ((!rect || !rect.height) && currentBlock()) rect = currentBlock().getBoundingClientRect();
      if (!rect) rect = root.getBoundingClientRect();
      const h = panel.offsetHeight || 260;
      const w = panel.offsetWidth || 300;
      const left = Math.max(10, Math.min(rect.left, window.innerWidth - w - 10));
      panel.style.left = left + 'px';
      // 优先放下面；下面放不下就放上面；两边都放不下就贴屏幕顶部
      let top;
      if (window.innerHeight - rect.bottom > h + 20) {
        top = rect.bottom + 8;
      } else if (rect.top > h + 20) {
        top = rect.top - h - 8;
      } else {
        top = Math.max(10, Math.min(rect.bottom, window.innerHeight - h - 10));
      }
      panel.style.top = top + 'px';
    }

    function openImageSizeDialog(sizeBtn) {
      const figure = sizeBtn.closest('figure');
      const img = figure && figure.querySelector('img');
      closePopovers();

      const currentWidth = (img && img.getAttribute('data-original-width')) || '100%';
      const currentAlt = (img && img.getAttribute('alt')) || '';
      const pop = el('div', 'tw-popover image-size-dialog show');
      pop.innerHTML =
        '<div class="tw-pop-title">图片设置</div>' +
        '<div class="tw-pop-row">' +
          '<input type="text" class="img-size-input" value="' + currentWidth + '" placeholder="如 80 或 100%">' +
          '<select class="img-size-unit">' +
            '<option value="%"' + (/%$/.test(currentWidth) || !/^\d+$/.test(currentWidth) ? ' selected' : '') + '>百分比</option>' +
            '<option value="px"' + (/px$/i.test(currentWidth) ? ' selected' : '') + '>像素</option>' +
          '</select>' +
        '</div>' +
        '<div class="tw-pop-hint">高度自动按比例。可填 50、80%、320px</div>' +
        '<input type="text" class="img-alt-input" value="' + escapeText(currentAlt).replace(/"/g, '&quot;') + '" placeholder="替代文本（Alt）—— 描述图片内容，利于无障碍和 SEO">' +
        '<div class="tw-pop-actions">' +
          '<button type="button" class="btn btn-sm img-size-reset">原始大小</button>' +
          '<button type="button" class="btn btn-sm btn-primary img-size-ok">保存</button>' +
        '</div>';
      document.body.appendChild(pop);

      const input = pop.querySelector('.img-size-input');
      const unit = pop.querySelector('.img-size-unit');
      const altInput = pop.querySelector('.img-alt-input');
      input.focus(); input.select();

      const apply = (raw) => {
        if (!img) return;
        let v = (raw == null ? input.value : raw).trim();
        if (v === '') v = '100%';
        // 纯数字 → 补单位
        if (/^\d+(\.\d+)?$/.test(v)) v = v + unit.value;
        img.setAttribute('data-original-width', v);
        if (/px$/i.test(v)) { img.style.maxWidth = 'none'; img.style.width = v; }
        else { img.style.maxWidth = v; img.style.width = ''; }
        img.setAttribute('alt', altInput.value.trim());
        changed();
      };
      pop.querySelector('.img-size-ok').addEventListener('click', () => { apply(); closePopovers(); });
      pop.querySelector('.img-size-reset').addEventListener('click', () => {
        if (!img) { closePopovers(); return; }
        img.setAttribute('data-original-width', '100%');
        img.style.maxWidth = '100%'; img.style.width = '';
        changed();
        closePopovers();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); apply(); closePopovers(); }
        if (e.key === 'Escape') { closePopovers(); }
      });
      // 摆到齿轮按钮旁边（之前传的是整个 figure，大图时弹窗会跑到屏幕外）
      positionNear(pop, sizeBtn);
      // 阻止点击面板造成编辑器失焦
      pop.addEventListener('mousedown', (e) => e.preventDefault());
      activePopover = pop;
    }

    /* —— 通用弹出层（字体 / 颜色 / 图片尺寸共用一套） —— */
    let activePopover = null;
    function closePopovers() {
      if (activePopover) { activePopover.remove(); activePopover = null; }
    }
    /** 把面板摆到某个元素附近，放不下就翻到上面 */
    function positionNear(panel, anchor) {
      const r = anchor.getBoundingClientRect();
      const h = panel.offsetHeight || 200;
      const w = panel.offsetWidth || 240;
      panel.style.left = Math.max(10, Math.min(r.left, window.innerWidth - w - 10)) + 'px';
      const below = window.innerHeight - r.bottom;
      panel.style.top = (below > h + 12 ? r.bottom + 6 : Math.max(10, r.top - h - 6)) + 'px';
    }

    document.addEventListener('mousedown', (e) => {
      if (!emojiPanel.hidden && !emojiPanel.contains(e.target) && !bar.contains(e.target)) emojiPanel.hidden = true;
      if (!mentionPanel.hidden && !mentionPanel.contains(e.target) && !bar.contains(e.target)) mentionPanel.hidden = true;
      if (!calloutPicker.hidden && !calloutPicker.contains(e.target)) {
        calloutPicker.hidden = true;
        // 点外面取消时清掉目标，避免下次误写入
        if (!emojiPanel.contains(e.target)) calloutEmojiTarget = null;
      }
      // 点击弹出层外面时关掉字体 / 颜色 / 图片尺寸弹出层
      if (activePopover && !activePopover.contains(e.target) && !bar.contains(e.target)) closePopovers();
      // 图片齿轮的点击改由 root 的 click 监听器处理，更可靠
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        emojiPanel.hidden = true; mentionPanel.hidden = true; calloutPicker.hidden = true;
        calloutEmojiTarget = null;
        closePopovers();
      }
    });

    /* ============================ 表格编辑工具条 ============================ */
    const tableBar = el('div', 'tw-table-bar');
    tableBar.hidden = true;
    tableBar.innerHTML =
      '<button type="button" data-act="addRowBelow" title="在下方加一行">+行</button>' +
      '<button type="button" data-act="addColRight" title="在右侧加一列">+列</button>' +
      '<span class="tw-sep"></span>' +
      '<button type="button" data-act="delRow" title="删除当前行">−行</button>' +
      '<button type="button" data-act="delCol" title="删除当前列">−列</button>';
    document.body.appendChild(tableBar);

    // 点工具条时选区可能已经丢了，必须记住最后一次所在的单元格
    let lastTableCell = null;

    function currentTableCell() {
      const sel = window.getSelection();
      if (!sel.rangeCount) return null;
      let n = sel.getRangeAt(0).startContainer;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n !== root) {
        if (n.tagName === 'TD' || n.tagName === 'TH') return n;
        n = n.parentNode;
      }
      return null;
    }
    function rememberTableCell() {
      const cell = currentTableCell();
      if (cell && root.contains(cell)) lastTableCell = cell;
      return cell || (lastTableCell && root.contains(lastTableCell) ? lastTableCell : null);
    }
    function maxColCount(table) {
      let m = 0;
      table.querySelectorAll('tr').forEach((r) => { if (r.children.length > m) m = r.children.length; });
      return m;
    }
    function focusCell(cell) {
      if (!cell || !root.contains(cell)) return;
      lastTableCell = cell;
      placeCaret(cell, true);
      showTableBar();
    }

    tableBar.addEventListener('mousedown', (e) => {
      // 阻止编辑器失焦，并在按下时锁定单元格
      e.preventDefault();
      rememberTableCell();
    });
    tableBar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const cell = rememberTableCell();
      if (!cell || !root.contains(cell)) return;
      const table = cell.closest('table');
      if (!table) return;
      const row = cell.parentNode;
      if (!row || row.tagName !== 'TR') return;
      let colIndex = [...row.children].indexOf(cell);
      if (colIndex < 0) colIndex = 0;

      switch (btn.dataset.act) {
        case 'addRowBelow': {
          const cellCount = Math.max(row.children.length, maxColCount(table), 1);
          const newRow = el('tr');
          const inHead = row.parentNode && row.parentNode.tagName === 'THEAD';
          for (let i = 0; i < cellCount; i++) newRow.appendChild(el('td', '', '　'));
          if (inHead) {
            let body = table.querySelector('tbody');
            if (!body) { body = el('tbody'); table.appendChild(body); }
            body.insertBefore(newRow, body.firstChild);
          } else if (row.nextSibling) {
            row.parentNode.insertBefore(newRow, row.nextSibling);
          } else {
            row.parentNode.appendChild(newRow);
          }
          focusCell(newRow.firstElementChild);
          break;
        }
        case 'addColRight': {
          [...table.querySelectorAll('tr')].forEach((r) => {
            while (r.children.length <= colIndex) {
              const padTag = (r.children[0] && r.children[0].tagName === 'TH') ? 'th' : 'td';
              r.appendChild(el(padTag, '', padTag === 'th' ? '标题' : '　'));
            }
            const ref = r.children[colIndex];
            const tag = ref.tagName === 'TH' ? 'th' : 'td';
            r.insertBefore(el(tag, '', tag === 'th' ? '标题' : '　'), ref.nextSibling);
          });
          focusCell(row.children[colIndex + 1] || cell);
          break;
        }
        case 'delRow': {
          const allRows = [...table.querySelectorAll('tr')];
          if (allRows.length <= 1) break; // 至少留一行
          const inHead = row.parentNode && row.parentNode.tagName === 'THEAD';
          const bodyRows = [...table.querySelectorAll('tbody tr')];
          // 光标在表头时：删最后一条数据行（表头本身不删，避免表格塌掉）
          let victim = row;
          if (inHead) {
            if (!bodyRows.length) break;
            victim = bodyRows[bodyRows.length - 1];
          }
          const nextFocusRow = (victim.nextElementSibling && victim.nextElementSibling.tagName === 'TR' ? victim.nextElementSibling : null)
            || (victim.previousElementSibling && victim.previousElementSibling.tagName === 'TR' ? victim.previousElementSibling : null)
            || table.querySelector('tr');
          let nextFocus = null;
          if (nextFocusRow && nextFocusRow !== victim) {
            nextFocus = nextFocusRow.children[Math.min(colIndex, nextFocusRow.children.length - 1)] || nextFocusRow.firstElementChild;
          }
          victim.remove();
          table.querySelectorAll('tbody').forEach((b) => { if (!b.querySelector('tr')) b.remove(); });
          focusCell(nextFocus || table.querySelector('th,td'));
          break;
        }
        case 'delCol': {
          const rows = [...table.querySelectorAll('tr')];
          if (!rows.length || maxColCount(table) <= 1) break; // 至少留一列
          rows.forEach((r) => {
            if (r.children[colIndex]) r.children[colIndex].remove();
          });
          // row 可能已被改列数，重新取当前行引用
          const liveRow = (lastTableCell && lastTableCell.parentNode) || row;
          const safeIdx = Math.min(colIndex, Math.max(0, liveRow.children.length - 1));
          focusCell(liveRow.children[safeIdx] || table.querySelector('th,td'));
          break;
        }
      }
      snapshot();
      changed();
      showTableBar();
    });

    function showTableBar() {
      const cell = rememberTableCell();
      if (!cell) { tableBar.hidden = true; return; }
      const table = cell.closest('table');
      if (!table || !root.contains(table)) { tableBar.hidden = true; return; }
      tableBar.hidden = false;
      const rect = table.getBoundingClientRect();
      const top = rect.top - 38;
      tableBar.style.top = (top < 6 ? rect.top + 6 : top) + 'px';
      tableBar.style.left = Math.max(6, rect.left) + 'px';
    }
    root.addEventListener('mouseup', showTableBar);
    root.addEventListener('click', showTableBar);
    document.addEventListener('selectionchange', () => {
      if (!(root.contains(document.activeElement) || document.activeElement === root)) return;
      const c = currentTableCell();
      if (c) { lastTableCell = c; showTableBar(); }
    });
    root.addEventListener('blur', () => {
      setTimeout(() => {
        if (!root.contains(document.activeElement) && !tableBar.matches(':hover')) {
          tableBar.hidden = true;
        }
      }, 200);
    });

    /* ============================ 撤销 / 重做 ============================ */
    let undoStack = [];
    let redoStack = [];
    let isRestoring = false;
    let snapshotTimer = null;

    function getTextOffset(node, offset) {
      try {
        const range = document.createRange();
        range.setStart(root, 0);
        range.setEnd(node, offset);
        return range.toString().length;
      } catch (e) { return -1; }
    }
    function findPositionAtOffset(offset) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      let acc = 0;
      while (walker.nextNode()) {
        const t = walker.currentNode;
        if (acc + t.length >= offset) return { node: t, offset: offset - acc };
        acc += t.length;
      }
      return null;
    }
    function snapshot() {
      if (isRestoring) return;
      const sel = window.getSelection();
      let caret = -1;
      if (sel.rangeCount && root.contains(sel.anchorNode)) caret = getTextOffset(sel.anchorNode, sel.anchorOffset);
      const html = root.innerHTML;
      const last = undoStack[undoStack.length - 1];
      if (last && last.html === html) return;
      undoStack.push({ html, caret });
      if (undoStack.length > 50) undoStack.shift();
      redoStack = [];
    }
    function restoreState(state) {
      isRestoring = true;
      root.innerHTML = state.html;
      root.querySelectorAll('figcaption').forEach((n) => n.setAttribute('data-placeholder', '加一句图片说明（可留空）'));
      root.querySelectorAll('.todo input').forEach((n) => { n.removeAttribute('disabled'); n.setAttribute('contenteditable', 'false'); });
      root.querySelectorAll('img').forEach((n) => n.setAttribute('contenteditable', 'false'));
      root.querySelectorAll('.callout-emoji').forEach((n) => n.setAttribute('contenteditable', 'false'));
      root.querySelectorAll('.mention, a.bookmark').forEach((n) => n.setAttribute('contenteditable', 'false'));
      root.querySelectorAll('figure').forEach((f) => {
        f.querySelectorAll('.image-size-btn').forEach((n) => n.remove());
        const g = document.createElement('button');
        g.className = 'image-size-btn';
        g.setAttribute('contenteditable', 'false');
        g.title = '设置图片尺寸';
        g.textContent = '⚙️';
        f.appendChild(g);
      });
      root.querySelectorAll('pre').forEach((pre) => { addLangBar(pre); });
      root.querySelectorAll('details').forEach((n) => n.setAttribute('open', ''));
      ensureTrailingParagraph();
      paintPlaceholders();
      if (state.caret >= 0) {
        const pos = findPositionAtOffset(state.caret);
        if (pos) {
          try {
            const range = document.createRange();
            range.setStart(pos.node, pos.offset);
            range.collapse(true);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
          } catch (e) { /* 忽略 */ }
        }
      }
      isRestoring = false;
      changed();
    }
    function doUndo() {
      // 栈顶常常就是「当前状态」（snapshot 在改完后入栈），先丢掉与当前相同的条目
      const curHtml = root.innerHTML;
      while (undoStack.length && undoStack[undoStack.length - 1].html === curHtml) undoStack.pop();
      if (!undoStack.length) return;
      const sel = window.getSelection();
      let caret = -1;
      if (sel.rangeCount && root.contains(sel.anchorNode)) caret = getTextOffset(sel.anchorNode, sel.anchorOffset);
      redoStack.push({ html: curHtml, caret });
      restoreState(undoStack.pop());
    }
    function doRedo() {
      if (!redoStack.length) return;
      const sel = window.getSelection();
      let caret = -1;
      if (sel.rangeCount && root.contains(sel.anchorNode)) caret = getTextOffset(sel.anchorNode, sel.anchorOffset);
      const curHtml = root.innerHTML;
      // 避免把与当前相同的状态再推进 undo
      if (!undoStack.length || undoStack[undoStack.length - 1].html !== curHtml) {
        undoStack.push({ html: curHtml, caret });
      }
      restoreState(redoStack.pop());
    }
    function clearHistory() { undoStack = []; redoStack = []; }

    /* ============================ 块拖拽排序 ============================ */
    const dragHandle = el('div', 'tw-drag-handle');
    dragHandle.innerHTML = '⠿';
    dragHandle.title = '拖拽调整顺序';
    document.body.appendChild(dragHandle);
    dragHandle.style.display = 'none';

    const dropIndicator = el('div', 'tw-drop-indicator');
    document.body.appendChild(dropIndicator);
    dropIndicator.style.display = 'none';

    let hoveredBlock = null;
    let draggedBlock = null;
    let hideHandleTimer = null;

    function placeHandle(block) {
      if (!block) return;
      const r = block.getBoundingClientRect();
      // 把手在块左侧；靠近视口左缘时翻到块内，避免点不到
      let left = r.left - 28;
      if (left < 6) left = r.left + 4;
      dragHandle.style.display = 'flex';
      dragHandle.style.top = Math.max(6, r.top + r.height / 2 - 11) + 'px';
      dragHandle.style.left = left + 'px';
    }
    function hideHandleSoon() {
      clearTimeout(hideHandleTimer);
      // 延迟隐藏：把手在 root 外面，鼠标移过去会触发 root mouseleave，
      // 若不延迟，把手会在点到之前被清掉
      hideHandleTimer = setTimeout(() => {
        if (draggedBlock) return;
        if (dragHandle.matches(':hover')) return;
        dragHandle.style.display = 'none';
        hoveredBlock = null;
      }, 180);
    }
    function cancelHideHandle() { clearTimeout(hideHandleTimer); }

    function blockAtPoint(x, y) {
      const blocks = [...root.children];
      for (let i = blocks.length - 1; i >= 0; i--) {
        const r = blocks[i].getBoundingClientRect();
        // 左侧多给 36px 命中区，方便移向把手
        if (y >= r.top && y <= r.bottom && x >= r.left - 36 && x <= r.right + 20) return blocks[i];
      }
      return null;
    }
    root.addEventListener('mousemove', (e) => {
      if (draggedBlock) return;
      cancelHideHandle();
      const block = blockAtPoint(e.clientX, e.clientY);
      if (block) {
        if (block !== hoveredBlock) hoveredBlock = block;
        placeHandle(block);
      } else if (hoveredBlock) {
        hideHandleSoon();
      }
    });
    root.addEventListener('mouseleave', () => {
      if (!draggedBlock) hideHandleSoon();
    });
    // 滚动时把手跟着当前块走，避免「漂」在旧位置
    window.addEventListener('scroll', () => {
      if (draggedBlock || !hoveredBlock) return;
      if (dragHandle.style.display !== 'none') placeHandle(hoveredBlock);
    }, true);
    dragHandle.addEventListener('mouseenter', cancelHideHandle);
    dragHandle.addEventListener('mouseleave', () => {
      if (!draggedBlock) hideHandleSoon();
    });
    dragHandle.addEventListener('mousedown', (e) => {
      if (!hoveredBlock) return;
      e.preventDefault();
      e.stopPropagation();
      cancelHideHandle();
      draggedBlock = hoveredBlock;
      draggedBlock.classList.add('tw-dragging');
      dragHandle.style.display = 'none';
      dropIndicator._target = null;
    });
    document.addEventListener('mousemove', (e) => {
      if (!draggedBlock) return;
      const blocks = [...root.children].filter((b) => b !== draggedBlock);
      let target = null, before = false;
      for (const block of blocks) {
        const r = block.getBoundingClientRect();
        const mid = r.top + r.height / 2;
        if (e.clientY < mid) { target = block; before = true; break; }
        target = block;
        before = false;
      }
      if (target) {
        const r = target.getBoundingClientRect();
        dropIndicator.style.display = 'block';
        dropIndicator.style.top = (before ? r.top - 1 : r.bottom - 1) + 'px';
        dropIndicator.style.left = r.left + 'px';
        dropIndicator.style.width = r.width + 'px';
        dropIndicator._target = target;
        dropIndicator._before = before;
      } else {
        dropIndicator.style.display = 'none';
        dropIndicator._target = null;
      }
    });
    document.addEventListener('mouseup', () => {
      if (!draggedBlock) return;
      draggedBlock.classList.remove('tw-dragging');
      if (dropIndicator._target && dropIndicator._target !== draggedBlock) {
        const target = dropIndicator._target;
        const before = dropIndicator._before;
        if (before) root.insertBefore(draggedBlock, target);
        else {
          if (target.nextSibling) root.insertBefore(draggedBlock, target.nextSibling);
          else root.appendChild(draggedBlock);
        }
        snapshot();
        changed();
      }
      dropIndicator.style.display = 'none';
      dropIndicator._target = null;
      draggedBlock = null;
      hoveredBlock = null;
    });

    /* ============================ 选中格式工具条 ============================ */
    // 字体选项（应用到当前块）
    const FONTS = [
      { cls: '',         label: '默认（无衬线）', sample: '永' },
      { cls: 'f-serif',  label: '衬线体',         sample: '永' },
      { cls: 'f-mono',   label: '等宽体',         sample: '永' },
      { cls: 'f-kai',    label: '楷体',           sample: '永' },
    ];
    // 文字颜色
    const TEXT_COLORS = [
      { cls: '',          label: '默认', sw: 'transparent', none: true },
      { cls: 'tc-red',    label: '红',   sw: '#dc2626' },
      { cls: 'tc-orange', label: '橙',   sw: '#ea580c' },
      { cls: 'tc-green',  label: '绿',   sw: '#16a34a' },
      { cls: 'tc-blue',   label: '蓝',   sw: '#2563eb' },
      { cls: 'tc-purple', label: '紫',   sw: '#7c3aed' },
      { cls: 'tc-gray',   label: '灰',   sw: '#6b7280' },
    ];
    // 高亮颜色
    const HL_COLORS = [
      { cls: 'hl-yellow', label: '黄', sw: '#fde68a' },
      { cls: 'hl-green',  label: '绿', sw: '#bbf7d0' },
      { cls: 'hl-blue',   label: '蓝', sw: '#bfdbfe' },
      { cls: 'hl-pink',   label: '粉', sw: '#fbcfe8' },
      { cls: 'hl-orange', label: '橙', sw: '#fed7aa' },
    ];

    const bar = el('div', 'tw-toolbar');
    bar.hidden = true;                       // 默认隐藏，编辑器获得焦点才显示（避免密码门时浮在遮罩上）
    bar.style.position = 'fixed';
    bar.style.top = '18px';
    bar.style.left = '50%';
    bar.style.transform = 'translateX(-50%)';
    bar.style.zIndex = '1500';               // 低于密码门(2000)，即使显示也被遮住
    bar.style.minWidth = '420px';
    bar.style.maxWidth = 'min(95vw, 980px)';
    bar.style.background = 'var(--glass-thick)';
    bar.style.border = '0.5px solid var(--glass-edge)';
    bar.style.borderRadius = '999px';
    bar.style.padding = '8px';
    bar.style.display = 'flex';
    bar.style.alignItems = 'center';
    bar.style.gap = '10px';
    bar.style.boxShadow = 'var(--shadow-dock)';

    // 密码门弹出时（首次进后台 / token 过期），工具栏必须隐藏
    function authMaskOpen() { return !!document.querySelector('.auth-mask'); }

    // 对齐按钮的 SVG 图标（原来显示成文本 "AlignLeft"，看着像坏的）
    const ico = (d) => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    const ICO_AL = ico('<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="18" y2="18"/>');
    const ICO_AC = ico('<line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="5" y1="18" x2="19" y2="18"/>');
    const ICO_AR = ico('<line x1="3" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="6" y1="18" x2="21" y2="18"/>');

    bar.innerHTML = [
      btn('bold', '<b>B</b>', '加粗 ⌘B'),
      btn('italic', '<i>I</i>', '斜体 ⌘I'),
      btn('underline', '<u>U</u>', '下划线 ⌘U'),
      btn('strike', '<s>S</s>', '删除线'),
      '<span class="tw-sep"></span>',
      btn('align-left', ICO_AL, '左对齐'),
      btn('align-center', ICO_AC, '居中'),
      btn('align-right', ICO_AR, '右对齐'),
      '<span class="tw-sep"></span>',
      btn('font', '<span class="tw-ico">字</span>', '字体'),
      btn('textcolor', '<span class="tw-tc-ico">A<i class="tw-tc-bar"></i></span>', '文字颜色'),
      btn('highlight', '<span class="tw-hl-ico">A</span>', '高亮颜色'),
      '<span class="tw-sep"></span>',
      btn('mark', '<span style="background:#fde68a;padding:0 3px;border-radius:3px">A</span>', '黄色高亮'),
      btn('code', '<code>&lt;&gt;</code>', '行内代码'),
      btn('link', '🔗', '加链接 ⌘K'),
      '<span class="tw-sep"></span>',
      btn('h2', 'H2', '设为中标题'),
      btn('h3', 'H3', '设为小标题'),
      btn('quote', '❝', '设为引用'),
      btn('clear', '⌫', '清除格式'),
      '<span class="tw-sep"></span>',
      btn('emoji', '😀', '表情'),
      btn('mention', '📄', '提及文章'),
    ].join('');
    document.body.appendChild(bar);

    function btn(cmd, label, title) {
      return `<button type="button" class="tw-tb" data-cmd="${cmd}" title="${title}">${label}</button>`;
    }

    bar.addEventListener('mousedown', (e) => e.preventDefault()); // 防止选区丢失
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('.tw-tb');
      if (!b) return;
      const cmd = b.dataset.cmd;
      if (cmd === 'font')      { openFontPopover(b); return; }
      if (cmd === 'textcolor') { openColorPopover(b); return; }
      if (cmd === 'highlight') { openHighlightPopover(b); return; }
      runCommand(cmd);
    });

    // 工具条显隐改为跟随编辑器焦点：输密码时编辑器拿不到焦点，工具条自然不显示
    root.addEventListener('focus', () => { if (!authMaskOpen()) bar.hidden = false; });
    root.addEventListener('blur', () => {
      // 延时一下，给点工具条按钮 / 弹出层留出时间
      setTimeout(() => {
        const ae = document.activeElement;
        if (ae && (root.contains(ae) || bar.contains(ae) || (activePopover && activePopover.contains(ae)))) return;
        bar.hidden = true;
      }, 160);
    });

    function runCommand(cmd) {
      switch (cmd) {
        case 'bold': document.execCommand('bold'); break;
        case 'italic': document.execCommand('italic'); break;
        case 'underline': document.execCommand('underline'); break;
        case 'strike': document.execCommand('strikeThrough'); break;
        case 'mark': toggleWrap('MARK'); break;
        case 'code': toggleWrap('CODE'); break;
        case 'link': makeLink(); break;
        case 'align-left': document.execCommand('justifyLeft'); break;
        case 'align-center': document.execCommand('justifyCenter'); break;
        case 'align-right': document.execCommand('justifyRight'); break;
        case 'h2': applyBlock('h2'); break;
        case 'h3': applyBlock('h3'); break;
        case 'quote': applyBlock('quote'); break;
        case 'clear':
          document.execCommand('removeFormat');
          unwrap('MARK'); unwrap('CODE');
          unwrapClass(/^tc-/);          // 顺带清掉文字色
          unwrapClass(/^hl-/);          // 顺带清掉高亮色
          clearFontOnBlock();           // 顺带清掉块级字体
          break;
        case 'emoji': openEmojiPanel(); break;
        case 'mention': openMentionPanel(); break;
      }
      changed();
      updateToolbar();
    }

    function toggleWrap(tag) {
      const existing = closestTag(tag);
      if (existing) { unwrapNode(existing); return; }
      const sel = window.getSelection();
      if (!sel.rangeCount || sel.isCollapsed) return;
      const range = sel.getRangeAt(0);
      const node = document.createElement(tag);
      try {
        node.appendChild(range.extractContents());
        range.insertNode(node);
        placeCaret(node, true);
      } catch (e) { /* 跨块选择时忽略 */ }
    }

    function unwrap(tag) {
      const n = closestTag(tag);
      if (n) unwrapNode(n);
    }

    function unwrapNode(n) {
      const parent = n.parentNode;
      while (n.firstChild) parent.insertBefore(n.firstChild, n);
      parent.removeChild(n);
    }

    function makeLink() {
      const existing = closestTag('A');
      const current = existing ? existing.getAttribute('href') : '';
      const url = window.prompt('输入链接地址（留空则取消链接）：', current || 'https://');
      if (url === null) return;
      if (!url.trim()) { if (existing) unwrapNode(existing); return; }
      document.execCommand('createLink', false, url.trim());
      const a = closestTag('A') || existing;
      if (a) { a.target = '_blank'; a.rel = 'noopener'; }
    }

    /* —— 字体 / 颜色 —— */
    // 当前光标所在的块（段落 / 标题 / 引用 / 列表项）
    function currentBlock() {
      const sel = window.getSelection();
      if (!sel.rangeCount) return null;
      let n = sel.getRangeAt(0).startContainer;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n !== root) {
        if (/^(P|H1|H2|H3|H4|H5|BLOCKQUOTE|LI|PRE|DIV)$/.test(n.tagName)) return n;
        n = n.parentNode;
      }
      return null;
    }
    function clearFontOnBlock() {
      const b = currentBlock();
      if (b) ['f-serif', 'f-mono', 'f-kai'].forEach((c) => b.classList.remove(c));
    }
    function applyFont(cls) {
      const b = currentBlock();
      if (!b) return;
      ['f-serif', 'f-mono', 'f-kai'].forEach((c) => b.classList.remove(c));
      if (cls) b.classList.add(cls);
      placeCaret(b, true);
      changed();
    }
    // 用指定 class 包住当前选区（允许嵌套，内层覆盖外层）
    function wrapInlineClass(cls) {
      const sel = window.getSelection();
      if (!sel.rangeCount || sel.isCollapsed) return;
      const range = sel.getRangeAt(0);
      const node = document.createElement('span');
      node.className = cls;
      try {
        node.appendChild(range.extractContents());
        range.insertNode(node);
        placeCaret(node, true);
      } catch (e) { /* 跨块选择时忽略 */ }
    }
    // 找最近一个 class 满足前缀正则的祖先
    function closestClass(prefixRegex) {
      const sel = window.getSelection();
      if (!sel.rangeCount) return null;
      let n = sel.getRangeAt(0).startContainer;
      if (n.nodeType === 3) n = n.parentNode;
      while (n && n !== root) {
        if (n.classList && [...n.classList].some((c) => prefixRegex.test(c))) return n;
        n = n.parentNode;
      }
      return null;
    }
    function unwrapClass(prefixRegex) {
      const n = closestClass(prefixRegex);
      if (n) unwrapNode(n);
    }
    function applyTextColor(cls) {
      unwrapClass(/^tc-/);          // 先去掉已有的文字色（整段去色，简单可靠）
      if (cls) wrapInlineClass(cls);
      changed();
    }
    function applyHighlight(cls) {
      unwrapClass(/^hl-/);
      unwrap('MARK');               // 顺手去掉黄色 <mark>
      if (cls) wrapInlineClass(cls);
      changed();
    }

    /* —— 字体 / 颜色弹出层 —— */
    function openFontPopover(anchorBtn) {
      closePopovers();
      const pop = el('div', 'tw-popover');
      pop.innerHTML = FONTS.map((f) =>
        '<button type="button" class="tw-pop-opt ' + f.cls + '" data-cls="' + f.cls + '">' +
          '<span class="tw-pop-sample">' + f.sample + '</span>' +
          '<span class="tw-pop-label">' + f.label + '</span>' +
        '</button>').join('');
      document.body.appendChild(pop);
      pop.addEventListener('mousedown', (e) => e.preventDefault());
      pop.querySelectorAll('.tw-pop-opt').forEach((o) =>
        o.addEventListener('click', () => { applyFont(o.dataset.cls); closePopovers(); }));
      activePopover = pop;
      positionNear(pop, anchorBtn);
    }
    function openColorPopover(anchorBtn) {
      closePopovers();
      const pop = el('div', 'tw-popover tw-pop-palette');
      pop.innerHTML = TEXT_COLORS.map((c) =>
        '<button type="button" class="tw-pop-swatch' + (c.none ? ' is-none' : '') + '" data-cls="' + c.cls + '" title="' + c.label + '">' +
          '<span class="tw-pop-chip" style="background:' + c.sw + '"></span>' +
        '</button>').join('');
      document.body.appendChild(pop);
      pop.addEventListener('mousedown', (e) => e.preventDefault());
      pop.querySelectorAll('.tw-pop-swatch').forEach((s) =>
        s.addEventListener('click', () => { applyTextColor(s.dataset.cls); closePopovers(); }));
      activePopover = pop;
      positionNear(pop, anchorBtn);
    }
    function openHighlightPopover(anchorBtn) {
      closePopovers();
      const pop = el('div', 'tw-popover tw-pop-palette');
      pop.innerHTML = HL_COLORS.map((c) =>
        '<button type="button" class="tw-pop-swatch" data-cls="' + c.cls + '" title="' + c.label + '">' +
          '<span class="tw-pop-chip" style="background:' + c.sw + '"></span>' +
        '</button>').join('');
      document.body.appendChild(pop);
      pop.addEventListener('mousedown', (e) => e.preventDefault());
      pop.querySelectorAll('.tw-pop-swatch').forEach((s) =>
        s.addEventListener('click', () => { applyHighlight(s.dataset.cls); closePopovers(); }));
      activePopover = pop;
      positionNear(pop, anchorBtn);
    }

    function updateToolbar() {
      const sel = window.getSelection();
      const inEditor = !!(sel && sel.rangeCount && root.contains(sel.anchorNode));
      // 密码门弹出时不要把工具条顶出来
      if (authMaskOpen()) { bar.hidden = true; return; }
      // 不再因选区折叠而隐藏工具条；显隐完全交给 focus / blur
      bar.hidden = false;
      ['bold', 'italic', 'underline'].forEach((c) => {
        const b = bar.querySelector('[data-cmd="' + c + '"]');
        if (b) b.classList.toggle('on', inEditor && document.queryCommandState(c));
      });
      bar.querySelector('[data-cmd="mark"]').classList.toggle('on', inEditor && !!closestTag('MARK'));
      bar.querySelector('[data-cmd="code"]').classList.toggle('on', inEditor && !!closestTag('CODE'));
      bar.querySelector('[data-cmd="link"]').classList.toggle('on', inEditor && !!closestTag('A'));
    }

    /* 工具条显隐改为跟随编辑器焦点，不再需要 selectionchange */
    /* ============================== 键盘处理 ============================== */
    root.addEventListener('keydown', (e) => {
      /* 菜单打开时，方向键由菜单接管 */
      if (menuOpen) {
        if (e.key === 'ArrowDown') { e.preventDefault(); menuIndex = (menuIndex + 1) % menuItems.length; highlight(); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); menuIndex = (menuIndex - 1 + menuItems.length) % menuItems.length; highlight(); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); chooseMenu(menuIndex); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      }

      const meta = e.metaKey || e.ctrlKey;

      /* 快捷键 */
      if (meta && e.key.toLowerCase() === 'k') { e.preventDefault(); makeLink(); changed(); return; }
      if (meta && e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); runCommand('mark'); return; }
      if (meta && e.key >= '1' && e.key <= '3') { e.preventDefault(); applyBlock('h' + e.key); return; }
      if (meta && e.key === '0') { e.preventDefault(); applyBlock('p'); return; }
      /* 撤销 / 重做 */
      if (meta && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); return; }
      if (meta && ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')) { e.preventDefault(); doRedo(); return; }

      /* 表格里 Tab 切换单元格（跨 thead/tbody，末尾自动加行） */
      const cell = currentTableCell();
      if (cell && e.key === 'Tab') {
        e.preventDefault();
        const tbl = cell.closest('table');
        const rows = tbl ? [...tbl.querySelectorAll('tr')] : [];
        const row = cell.parentNode;
        const rowIndex = rows.indexOf(row);
        const colIndex = [...row.children].indexOf(cell);
        if (e.shiftKey) {
          if (colIndex > 0) placeCaret(row.children[colIndex - 1], true);
          else if (rowIndex > 0) placeCaret(rows[rowIndex - 1].lastElementChild, true);
        } else {
          if (colIndex < row.children.length - 1) placeCaret(row.children[colIndex + 1], true);
          else if (rowIndex < rows.length - 1) placeCaret(rows[rowIndex + 1].firstElementChild, true);
          else if (tbl) {
            const cols = row.children.length;
            const newRow = el('tr');
            for (let i = 0; i < cols; i++) newRow.appendChild(el('td', '', '　'));
            const body = tbl.querySelector('tbody') || tbl;
            body.appendChild(newRow);
            placeCaret(newRow.firstElementChild, true);
            changed();
          }
        }
        showTableBar();
        return;
      }

      /* 代码块里回车不跳出，Tab 缩进 */
      const pre = closestTag('PRE');
      if (pre) {
        if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); return; }
        if (e.key === 'Enter' && !e.shiftKey && !meta) {
          e.preventDefault();
          document.execCommand('insertText', false, '\n');
          return;
        }
        if (e.key === 'Enter' && meta) {   // ⌘回车 = 跳出代码块
          e.preventDefault();
          const p = insertAfter(pre, el('p', '', '<br>'));
          placeCaret(p, true);
          changed();
          return;
        }
      }

      /* 折叠列表：标题行回车 = 进入内容区；内容区最后一个空行回车 = 跳出 */
      const summary = closestTag('SUMMARY');
      if (summary && e.key === 'Enter') {
        e.preventDefault();
        const details = summary.parentNode;
        let body = summary.nextElementSibling;
        if (!body) { body = el('p', '', '<br>'); details.appendChild(body); }
        details.setAttribute('open', '');
        placeCaret(body, true);
        return;
      }
      const details = closestTag('DETAILS');
      if (details && e.key === 'Enter' && !e.shiftKey) {
        const blockInDetails = window.getSelection().rangeCount
          ? window.getSelection().getRangeAt(0).startContainer : null;
        let n = blockInDetails && blockInDetails.nodeType === 3 ? blockInDetails.parentNode : blockInDetails;
        while (n && n.parentNode !== details) n = n.parentNode;
        if (n && n === details.lastElementChild && !n.textContent.trim()) {
          e.preventDefault();
          n.remove();
          const p = insertAfter(details, el('p', '', '<br>'));
          placeCaret(p, true);
          changed();
          return;
        }
      }

      /* 回车：从标题/待办/标注继续时回到正文 */
      if (e.key === 'Enter' && !e.shiftKey) {
        const block = currentBlock();
        if (!block) return;

        if (/^H[1-3]$/.test(block.tagName)) {
          e.preventDefault();
          const p = insertAfter(block, el('p', '', '<br>'));
          placeCaret(p, true);
          changed();
          return;
        }
        if (block.classList && block.classList.contains('todo')) {
          e.preventDefault();
          if (!block.textContent.trim()) {           // 空待办项 → 退回正文
            const p = replaceBlock(block, el('p', '', '<br>'));
            placeCaret(p, true);
          } else {
            const n = insertAfter(block, todoNode(''));
            placeCaret(n.querySelector('.todo-text'), true);
          }
          changed();
          return;
        }
        if (block.classList && block.classList.contains('callout')) {
          const body = block.querySelector('.callout-body');
          if (body && !body.textContent.trim()) {
            e.preventDefault();
            const p = insertAfter(block, el('p', '', '<br>'));
            placeCaret(p, true);
            changed();
            return;
          }
        }
      }

      /* 退格：在块开头把特殊块变回正文 */
      if (e.key === 'Backspace') {
        const sel = window.getSelection();
        const block = currentBlock();
        if (block && sel.isCollapsed && sel.anchorOffset === 0) {
          const atStart = isCaretAtBlockStart(block);
          if (atStart) {
            if (/^(H1|H2|H3|BLOCKQUOTE|PRE)$/.test(block.tagName) ||
                (block.classList && (block.classList.contains('todo') || block.classList.contains('callout')))) {
              e.preventDefault();
              const p = replaceBlock(block, el('p', '', block.textContent ? escapeText(block.textContent) : '<br>'));
              placeCaret(p, false);
              changed();
              return;
            }
          }
        }
      }
    });

    function isCaretAtBlockStart(block) {
      const sel = window.getSelection();
      if (!sel.rangeCount) return false;
      const r = sel.getRangeAt(0).cloneRange();
      r.selectNodeContents(block);
      r.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset);
      return r.toString().length === 0;
    }

    /* ------------------------ 输入监听：/ 菜单 + Markdown ------------------------ */
    function updateSlashMenuFromCaret() {
      try {
        const anchor = slashMenuAnchor();
        if (anchor) {
          if (!menuOpen) openMenu(anchor);
          else {
            if (!slashAnchor || !root.contains(slashAnchor)) slashAnchor = anchor;
            const before = textBeforeCaretIn(slashAnchor || anchor);
            const at = before.lastIndexOf('/');
            renderMenu(at === -1 ? '' : before.slice(at + 1));
            positionMenu();
          }
          return true;
        }
        if (menuOpen) closeMenu();
        return false;
      } catch (err) {
        console.warn('[slash menu]', err);
        return false;
      }
    }

    root.addEventListener('input', () => {
      updateSlashMenuFromCaret();

      /* Markdown 简写（仅普通段落） */
      const top = currentBlock();
      const textBlock = caretTextBlock();
      if (!menuOpen && top && top.tagName === 'P' && textBlock === top) {
        const t = top.textContent;
        const rules = [
          [/^#\s/, 'h1'], [/^##\s/, 'h2'], [/^###\s/, 'h3'],
          [/^[-*+]\s/, 'ul'], [/^1[.、]\s/, 'ol'],
          [/^>\s/, 'quote'], [/^\[\]\s/, 'todo'], [/^```$/, 'pre'],
          [/^(---|===|\*\*\*)$/, 'hr'],
        ];
        for (const [re, key] of rules) {
          if (re.test(t)) {
            top.textContent = t.replace(re, '');
            applyBlock(key, key !== 'pre' && key !== 'hr');
            return;
          }
        }
      }
      changed();
    });

    // keydown/keyup 兜底：有些浏览器对 contenteditable 的 input 时机很怪
    root.addEventListener('keydown', (e) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !menuOpen) {
        // 等浏览器把 / 写入 DOM 后再检测
        setTimeout(updateSlashMenuFromCaret, 0);
      }
    });
    root.addEventListener('keyup', (e) => {
      if (e.key === '/' || e.key === 'Process' || e.key === 'Unidentified' || menuOpen || e.key === 'Backspace') {
        updateSlashMenuFromCaret();
      }
      showTableBar();
    });

    /* -------------------------- 标注框换图标 & 待办勾选 & 图片齿轮 -------------------------- */
    root.addEventListener('click', (e) => {
      // 图片尺寸齿轮按钮 —— 用 root 的 click 比依赖 document mousedown 可靠
      const sizeBtn = e.target.closest('.image-size-btn');
      if (sizeBtn) {
        e.preventDefault();
        e.stopPropagation();
        openImageSizeDialog(sizeBtn);
        return;
      }
      const emoji = e.target.closest('.callout-emoji');
      if (emoji) {
        e.preventDefault();
        e.stopPropagation();
        calloutEmojiTarget = emoji;
        openCalloutIconPicker(emoji);
        return;
      }
      const cb = e.target.closest('.todo input');
      if (cb) {
        const item = cb.closest('.todo');
        setTimeout(() => { item.classList.toggle('done', cb.checked); changed(); }, 0);
      }
    });

    document.addEventListener('mousedown', (e) => {
      if (menuOpen && !menu.contains(e.target)) closeMenu();
    });

    /* -------------------------------- 输出 -------------------------------- */
    let changeTimer;
    function changed() {
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => onChange(getHTML()), 200);
      paintPlaceholders();
      clearTimeout(snapshotTimer);
      snapshotTimer = setTimeout(snapshot, 600);
    }

    function paintPlaceholders() {
      root.querySelectorAll('p, h1, h2, h3, li').forEach((n) => {
        n.toggleAttribute('data-empty', !n.textContent.trim());
      });
    }

    /** 导出干净的 HTML（去掉编辑器专用的临时状态） */
    function getHTML() {
      const box = el('div');
      box.innerHTML = root.innerHTML;
      box.querySelectorAll('[data-empty]').forEach((n) => n.removeAttribute('data-empty'));
      box.querySelectorAll('.uploading, .upload-error').forEach((n) => n.remove());
      box.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
      // 齿轮按钮只是编辑器用的 UI，绝不能存进正文、带到阅读页
      box.querySelectorAll('.image-size-btn').forEach((n) => n.remove());
      // 代码块的语言选择条也是编辑器 UI，不存进正文
      box.querySelectorAll('.pre-lang-bar').forEach((n) => n.remove());
      box.querySelectorAll('figcaption').forEach((n) => {
        n.removeAttribute('data-placeholder');
        if (!n.textContent.trim()) n.remove();
      });
      box.querySelectorAll('.todo input').forEach((n) => {
        n.setAttribute('disabled', '');
        if (n.checked) n.setAttribute('checked', '');
      });
      // 目录块的内容由阅读页按标题自动生成，底稿里只留空壳
      box.querySelectorAll('.article-toc').forEach((n) => { n.innerHTML = ''; });
      // 去掉末尾多余空段落
      let last = box.lastElementChild;
      while (last && last.tagName === 'P' && !last.textContent.trim() && !last.querySelector('img')) {
        last.remove();
        last = box.lastElementChild;
      }
      return box.innerHTML.trim();
    }

    function setHTML(html) {
      root.innerHTML = html && html.trim() ? html : '<p><br></p>';
      root.querySelectorAll('figcaption').forEach((n) => n.setAttribute('data-placeholder', '加一句图片说明（可留空）'));
      root.querySelectorAll('.todo input').forEach((n) => {
        n.removeAttribute('disabled');
        n.setAttribute('contenteditable', 'false');
      });
      root.querySelectorAll('img').forEach((n) => n.setAttribute('contenteditable', 'false'));
      root.querySelectorAll('.callout-emoji').forEach((n) => n.setAttribute('contenteditable', 'false'));
      root.querySelectorAll('.mention, a.bookmark').forEach((n) => n.setAttribute('contenteditable', 'false'));
      // 给每个 figure 补上齿轮按钮（旧正文里可能没有），同时保证只有一个
      root.querySelectorAll('figure').forEach((f) => {
        f.querySelectorAll('.image-size-btn').forEach((n) => n.remove());
        const g = document.createElement('button');
        g.className = 'image-size-btn';
        g.setAttribute('contenteditable', 'false');
        g.title = '设置图片尺寸';
        g.textContent = '⚙️';
        f.appendChild(g);
      });
      // 给代码块补上语言选择条
      root.querySelectorAll('pre').forEach((pre) => { addLangBar(pre); });
      root.querySelectorAll('details').forEach((n) => n.setAttribute('open', ''));   // 编辑时全展开，免得内容藏着改不到
      ensureTrailingParagraph();
      paintPlaceholders();
      clearHistory();
      snapshot();
    }

    paintPlaceholders();

    return {
      root, getHTML, setHTML,
      focus: () => root.focus(),
      insertImageFile,
      applyBlock,
      getText: () => root.textContent || '',
      undo: doUndo,
      redo: doRedo,
    };
  }

  return { create, BLOCKS, sanitize };
})();
