'use strict';

const { Plugin, PluginSettingTab, Setting, setIcon } = require('obsidian');

const CHAT_SELECTOR = '[data-testid="chat-messages"]';
const MSG_SELECTOR = '[data-message-key]';

/* ---------- React fiber 读取（只读，不写 Copilot） ---------- */

function getReactKey(el, prefix) {
  if (!el) return null;
  try {
    for (const k of Object.keys(el)) {
      if (k.startsWith(prefix)) return el[k];
    }
  } catch (e) { /* ignore */ }
  return null;
}

function tryReadMessage(props) {
  if (!props || typeof props !== 'object') return null;
  const m = props.message;
  if (m && typeof m === 'object' && ('sender' in m || 'message' in m)) return m;
  return null;
}

function findMessageData(el) {
  try {
    let m = tryReadMessage(getReactKey(el, '__reactProps$'));
    if (m) return m;
    let f = getReactKey(el, '__reactFiber$');
    let depth = 0;
    while (!m && f && depth < 40) {
      m = tryReadMessage(f.memoizedProps) || tryReadMessage(f.pendingProps);
      f = f.return;
      depth++;
    }
    return m;
  } catch (e) {
    return null;
  }
}

function textOf(message) {
  let t = message && message.message;
  if (Array.isArray(t)) {
    t = t.map((x) => (typeof x === 'string' ? x : (x && x.text) || '')).join(' ');
  }
  return t == null ? '' : String(t);
}

function cleanTitle(text) {
  let s = text || '';
  s = s.replace(/!?\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, '$1');
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  s = s.replace(/[*_`#>~]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length > 60) s = s.slice(0, 60) + '…';
  return s || '(空消息)';
}

/* ---------- DOM 工具 ---------- */

function getHostEl(chatEl) {
  return chatEl.closest('.view-content') || chatEl.closest('.workspace-leaf-content') || chatEl.parentElement;
}

function findMsgEl(chatEl, key) {
  const els = chatEl.querySelectorAll(MSG_SELECTOR);
  for (const el of els) {
    if (el.getAttribute('data-message-key') === key) return el;
  }
  return null;
}

function scrollChatTo(chatEl, msgEl) {
  try {
    if (!chatEl || !msgEl) return;
    const c = chatEl.getBoundingClientRect();
    const m = msgEl.getBoundingClientRect();
    const delta = m.top - c.top;
    const target = chatEl.scrollTop + delta - (chatEl.clientHeight / 2 - msgEl.clientHeight / 2);
    chatEl.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  } catch (e) { /* ignore */ }
}

/* ---------- 设置页 ---------- */

class CopilotOutlineSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: 'Copilot 对话目录' });
    containerEl.createEl('p', {
      cls: 'setting-item-description',
      text: '只读补充插件，不修改 Copilot。以下选项即时生效并保存。',
    });

    new Setting(containerEl)
      .setName('默认展开目录')
      .setDesc('打开 Copilot 聊天时自动展开面板。')
      .addToggle((t) => t
        .setValue(!!this.plugin.settings.open)
        .onChange((v) => this.plugin.applyOpenToAll(v)));

    new Setting(containerEl)
      .setName('默认面板宽度')
      .setDesc('拖动面板左边缘也会记住宽度。')
      .addSlider((s) => s
        .setLimits(160, 720, 10)
        .setValue(Number(this.plugin.settings.width) || 240)
        .setDynamicTooltip()
        .onChange((v) => this.plugin.applyWidthToAll(v)));

    new Setting(containerEl)
      .setName('磨砂背景')
      .setDesc('半透明磨砂效果；关闭则使用实底。')
      .addToggle((t) => t
        .setValue(!!this.plugin.settings.frosted)
        .onChange((v) => this.plugin.setFrosted(v)));

    new Setting(containerEl)
      .setName('磨砂强度')
      .setDesc('数值越大，背景越透明、模糊越强（需开启磨砂背景）。')
      .addSlider((s) => s
        .setLimits(0, 100, 5)
        .setValue(Number(this.plugin.settings.frostStrength) || 60)
        .setDynamicTooltip()
        .onChange((v) => this.plugin.applyFrostStrengthToAll(v)));

    new Setting(containerEl)
      .setName('显示右侧把手')
      .setDesc('关闭后需通过命令或功能区图标打开目录。')
      .addToggle((t) => t
        .setValue(this.plugin.settings.showHandle !== false)
        .onChange((v) => this.plugin.applyShowHandleToAll(v)));

    new Setting(containerEl)
      .setName('高亮当前消息')
      .setDesc('滚动聊天时在目录里高亮当前所在消息。')
      .addToggle((t) => t
        .setValue(this.plugin.settings.highlight !== false)
        .onChange((v) => this.plugin.applyHighlightToAll(v)));

    new Setting(containerEl)
      .setName('恢复默认')
      .setDesc('把以上选项重置为默认值。')
      .addButton((b) => b
        .setButtonText('重置')
        .onClick(async () => {
          this.plugin.settings = { open: false, width: 240, frosted: false, showHandle: true, highlight: true, frostStrength: 60 };
          await this.plugin.saveData(this.plugin.settings);
          this.plugin.applyOpenToAll(this.plugin.settings.open);
          this.plugin.applyWidthToAll(this.plugin.settings.width);
          this.plugin.setFrosted(this.plugin.settings.frosted);
          this.plugin.applyShowHandleToAll(this.plugin.settings.showHandle);
          this.plugin.applyHighlightToAll(this.plugin.settings.highlight);
          this.plugin.applyFrostStrengthToAll(this.plugin.settings.frostStrength);
          this.display();
        }));
  }
}

/* ---------- 插件 ---------- */

module.exports = class CopilotChatOutline extends Plugin {
  async onload() {
    this.settings = Object.assign({ open: false, width: 240, frosted: false, showHandle: true, highlight: true, frostStrength: 60 }, (await this.loadData()) || {});
    this.entries = new Map();
    this._syncTimer = null;
    this._scrollRaf = new Map();

    this.documents = new Set();
    this.docObservers = new Map();
    this.addDocument(document);
    this.registerDomDocuments();
    this.registerEvent(this.app.workspace.on('window-open', (_w, win) => {
      if (!win || !win.document) return;
      const add = () => this.addDocument(win.document);
      if (win.document.body) add();
      else win.document.addEventListener('DOMContentLoaded', add, { once: true });
    }));

    this.registerEvent(this.app.workspace.on('layout-change', () => this.scheduleSync()));
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.scheduleSync()));

    this.addRibbonIcon('list', '切换 Copilot 对话目录', () => this.toggleLastPanel());
    this.addCommand({
      id: 'toggle-copilot-chat-outline',
      name: '切换 Copilot 对话目录',
      callback: () => this.toggleLastPanel(),
    });

    this.addSettingTab(new CopilotOutlineSettingTab(this.app, this));

    this.scheduleSync();
  }

  onunload() {
    if (this.docObservers) {
      for (const obs of this.docObservers.values()) obs.disconnect();
      this.docObservers.clear();
    }
    if (this.documents) this.documents.clear();
    if (this._syncTimer) window.clearTimeout(this._syncTimer);
    for (const entry of this.entries.values()) this.teardown(entry);
    this.entries.clear();
  }

  addDocument(doc) {
    try {
      if (!doc || this.documents.has(doc) || !doc.body) return;
      this.documents.add(doc);
      const obs = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (this.isRelevantMutation(m)) { this.scheduleSync(); return; }
        }
      });
      obs.observe(doc.body, { childList: true, subtree: true });
      this.docObservers.set(doc, obs);
      this.scheduleSync();
    } catch (e) { /* ignore */ }
  }

  removeDocument(doc) {
    try {
      const obs = this.docObservers.get(doc);
      if (obs) obs.disconnect();
      this.docObservers.delete(doc);
      this.documents.delete(doc);
    } catch (e) { /* ignore */ }
  }

  registerDomDocuments() {
    try {
      this.app.workspace.iterateAllLeaves((leaf) => {
        const el = leaf && leaf.view && leaf.view.containerEl;
        if (el && el.ownerDocument) this.addDocument(el.ownerDocument);
      });
    } catch (e) { /* ignore */ }
  }

  scheduleSync() {
    if (this._syncTimer) return;
    this._syncTimer = window.setTimeout(() => {
      this._syncTimer = null;
      this.sync();
    }, 350);
  }

  isRelevantMutation(m) {    try {
      const t = m.target;
      if (t && t.nodeType === 1) {
        // 忽略我们自己注入的浮层变化
        if (t.closest && t.closest('.copilot-chat-outline-float')) return false;
        // Copilot 聊天视图内的变化
        if (t.closest && t.closest('.workspace-leaf-content[data-type^="copilot"]')) return true;
      }
      if (m.addedNodes && m.addedNodes.length) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.classList && n.classList.contains('copilot-chat-outline-float')) continue;
          if ((n.matches && n.matches(CHAT_SELECTOR)) || (n.querySelector && n.querySelector(CHAT_SELECTOR))) return true;
        }
      }
      return false;
    } catch (e) {
      return true;
    }
  }

  sync() {
    try {
      const seen = new Set();
      for (const doc of Array.from(this.documents)) {
        if (!doc.defaultView || doc.defaultView.closed) { this.removeDocument(doc); continue; }
        doc.querySelectorAll(CHAT_SELECTOR).forEach((chatEl) => {
          const host = getHostEl(chatEl);
          if (!host) return;
          seen.add(host);

          let entry = this.entries.get(host);
          if (entry && (!entry.wrapper.isConnected || entry.host !== host)) {
            this.teardown(entry);
            this.entries.delete(host);
            entry = null;
          }
          if (!entry) {
            entry = this.instrument(host, chatEl);
            if (entry) this.entries.set(host, entry);
          } else if (entry.chatEl !== chatEl) {
            if (entry.onScroll) entry.chatEl.removeEventListener('scroll', entry.onScroll);
            entry.chatEl = chatEl;
            entry.userEls = null;
            entry.userElsSig = null;
            entry.signature = null;
            chatEl.addEventListener('scroll', entry.onScroll, { passive: true });
          }
        });
      }

      for (const [host, entry] of Array.from(this.entries.entries())) {
        if (!seen.has(host) || !host.isConnected) {
          this.teardown(entry);
          this.entries.delete(host);
        }
      }

      for (const entry of this.entries.values()) this.renderEntry(entry);
    } catch (e) {
      console.error('[copilot-chat-outline] sync error', e);
    }
  }

  instrument(host, chatEl) {
    try {
      if (!host) return null;

      const doc = host.ownerDocument || document;
      const win = doc.defaultView || window;

      host.querySelectorAll(':scope > .copilot-chat-outline-float').forEach((n) => n.remove());

      let originalPosition = null;
      let positionChanged = false;
      if (win.getComputedStyle(host).position === 'static') {
        originalPosition = host.style.position;
        host.style.position = 'relative';
        positionChanged = true;
      }

      const wrapper = doc.createElement('div');
      wrapper.className = 'copilot-chat-outline-float';

      // 贴边把手
      const toggle = doc.createElement('button');
      toggle.className = 'copilot-chat-outline-toggle';
      toggle.setAttribute('aria-label', '对话目录');
      setIcon(toggle, 'list');
      wrapper.appendChild(toggle);

      // 侧栏式面板
      const panel = doc.createElement('div');
      panel.className = 'copilot-chat-outline-panel';
      panel.style.width = Math.max(160, Number(this.settings.width) || 240) + 'px';
      if (this.settings.frosted) panel.classList.add('is-frosted');
      this.applyFrostVars({ panel }, Number(this.settings.frostStrength));

      // 左侧拖动条
      const resizer = doc.createElement('div');
      resizer.className = 'copilot-chat-outline-resizer';
      panel.appendChild(resizer);

      const header = doc.createElement('div');
      header.className = 'copilot-chat-outline-header';
      const title = doc.createElement('div');
      title.className = 'copilot-chat-outline-title';
      title.textContent = '对话目录';

      const frost = doc.createElement('button');
      frost.className = 'copilot-chat-outline-frost';
      frost.setAttribute('aria-label', '切换磨砂背景');
      setIcon(frost, 'droplet');
      if (this.settings.frosted) frost.classList.add('is-on');

      const close = doc.createElement('button');
      close.className = 'copilot-chat-outline-close';
      close.setAttribute('aria-label', '收起');
      setIcon(close, 'chevrons-right');

      header.appendChild(title);
      header.appendChild(frost);
      header.appendChild(close);

      const list = doc.createElement('div');
      list.className = 'copilot-chat-outline-list';

      panel.appendChild(header);
      panel.appendChild(list);
      wrapper.appendChild(panel);
      host.appendChild(wrapper);

      const entry = {
        host,
        chatEl,
        wrapper,
        toggle,
        panel,
        list,
        originalPosition,
        positionChanged,
        signature: null,
        activeKey: null,
        onScroll: null,
        frostBtn: frost,
        userEls: null,
        userElsSig: null,
        win,
      };

      toggle.addEventListener('click', () => this.setEntryOpen(entry, true));
      close.addEventListener('click', () => this.setEntryOpen(entry, false));
      frost.addEventListener('click', () => this.setFrosted(!this.settings.frosted));

      resizer.addEventListener('pointerdown', (e) => {
        try {
          e.preventDefault();
          resizer.setPointerCapture(e.pointerId);
          const hostRect = host.getBoundingClientRect();
          const maxW = Math.max(160, Math.min(hostRect.width * 0.8, 720));
          const onMove = (ev) => {
            const w = Math.min(Math.max(hostRect.right - ev.clientX, 160), maxW);
            panel.style.width = Math.round(w) + 'px';
          };
          const onUp = () => {
            resizer.removeEventListener('pointermove', onMove);
            resizer.removeEventListener('pointerup', onUp);
            resizer.removeEventListener('pointercancel', onUp);
            try { resizer.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
            const w = parseInt(panel.style.width, 10);
            if (!Number.isNaN(w)) {
              this.settings.width = w;
              this.saveData(this.settings).catch(() => {});
            }
          };
          resizer.addEventListener('pointermove', onMove);
          resizer.addEventListener('pointerup', onUp);
          resizer.addEventListener('pointercancel', onUp);
        } catch (_) { /* ignore */ }
      });

      entry.onScroll = () => {
        if (this._scrollRaf.get(entry)) return;
        const raf = (entry.win || window).requestAnimationFrame(() => {
          this._scrollRaf.delete(entry);
          this.updateHighlight(entry);
        });
        this._scrollRaf.set(entry, raf);
      };
      chatEl.addEventListener('scroll', entry.onScroll, { passive: true });

      if (this.settings.open) {
        panel.classList.add('is-open');
        toggle.classList.add('is-hidden');
      }
      if (this.settings.showHandle === false) {
        toggle.classList.add('is-hidden');
      }

      return entry;
    } catch (e) {
      console.error('[copilot-chat-outline] instrument error', e);
      return null;
    }
  }

  teardown(entry) {
    try {
      if (entry.onScroll && entry.chatEl) entry.chatEl.removeEventListener('scroll', entry.onScroll);
      if (entry.wrapper && entry.wrapper.parentElement) entry.wrapper.remove();
      if (entry.positionChanged && entry.host) entry.host.style.position = entry.originalPosition || '';
      const raf = this._scrollRaf.get(entry);
      if (raf) (entry.win || window).cancelAnimationFrame(raf);
      this._scrollRaf.delete(entry);
      entry.userEls = null;
      entry.userElsSig = null;
    } catch (e) { /* ignore */ }
  }

  setEntryOpen(entry, open) {
    try {
      if (!entry || !entry.panel) return;
      entry.panel.classList.toggle('is-open', open);
      entry.toggle.classList.toggle('is-hidden', open || this.settings.showHandle === false);
      if (open) this.renderEntry(entry);
      this.settings.open = open;
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  isEntryOpen(entry) {
    return !!entry && !!entry.panel && entry.panel.classList.contains('is-open');
  }

  setFrosted(on) {
    try {
      this.settings.frosted = !!on;
      for (const entry of this.entries.values()) {
        if (entry.panel) entry.panel.classList.toggle('is-frosted', this.settings.frosted);
        if (entry.frostBtn) entry.frostBtn.classList.toggle('is-on', this.settings.frosted);
      }
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  applyOpenToAll(open) {
    try {
      this.settings.open = !!open;
      for (const entry of this.entries.values()) {
        if (entry.panel) entry.panel.classList.toggle('is-open', this.settings.open);
        if (entry.toggle) entry.toggle.classList.toggle('is-hidden', this.settings.open || this.settings.showHandle === false);
      }
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  applyWidthToAll(width) {
    try {
      const w = Math.max(160, Number(width) || 240);
      this.settings.width = w;
      for (const entry of this.entries.values()) {
        if (entry.panel) entry.panel.style.width = w + 'px';
      }
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  applyShowHandleToAll(show) {
    try {
      this.settings.showHandle = !!show;
      for (const entry of this.entries.values()) {
        if (entry.toggle) entry.toggle.classList.toggle('is-hidden', !this.settings.showHandle || this.isEntryOpen(entry));
      }
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  applyHighlightToAll(on) {
    try {
      this.settings.highlight = !!on;
      for (const entry of this.entries.values()) {
        if (!this.settings.highlight && entry.list) {
          entry.list.querySelectorAll('.copilot-chat-outline-item').forEach((li) => li.classList.remove('is-active'));
          entry.activeKey = null;
        } else {
          this.updateHighlight(entry);
        }
      }
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  applyFrostStrengthToAll(strength) {
    try {
      const s = Math.max(0, Math.min(100, Number(strength)));
      this.settings.frostStrength = s;
      for (const entry of this.entries.values()) this.applyFrostVars(entry, s);
      this.saveData(this.settings).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  applyFrostVars(entry, strength) {
    try {
      if (!entry || !entry.panel) return;
      const s = Math.max(0, Math.min(100, Number(strength)));
      const blur = 4 + s * 0.25;
      const alpha = 88 - s * 0.44;
      const sat = 1 + s * 0.006;
      entry.panel.style.setProperty('--frost-blur', blur.toFixed(1) + 'px');
      entry.panel.style.setProperty('--frost-alpha', alpha.toFixed(1) + '%');
      entry.panel.style.setProperty('--frost-sat', sat.toFixed(2));
    } catch (e) { /* ignore */ }
  }

  getUserEls(entry) {
    try {
      if (!entry || !entry.chatEl) return [];
      const all = entry.chatEl.querySelectorAll(MSG_SELECTOR);
      const keySig = Array.from(all, (el) => el.getAttribute('data-message-key') || '').join('|');
      if (entry.userEls && entry.userElsSig === keySig && entry.userEls.every((x) => x.el.isConnected)) {
        return entry.userEls;
      }
      const out = [];
      all.forEach((el) => {
        const msg = findMessageData(el);
        if (!msg || msg.sender !== 'user') return;
        const key = el.getAttribute('data-message-key');
        if (!key) return;
        out.push({ key, el, title: cleanTitle(textOf(msg)) });
      });
      entry.userEls = out;
      entry.userElsSig = keySig;
      return out;
    } catch (e) {
      console.error('[copilot-chat-outline] scan error', e);
      return [];
    }
  }

  renderEntry(entry) {
    try {
      if (!entry || !entry.list) return;
      const doc = entry.list.ownerDocument || document;
      const items = this.getUserEls(entry);
      const signature = items.map((i) => i.key).join('|');
      if (signature === entry.signature) {
        this.updateHighlight(entry);
        return;
      }
      entry.signature = signature;
      entry.list.replaceChildren();

      if (!items.length) {
        const empty = doc.createElement('div');
        empty.className = 'copilot-chat-outline-empty';
        empty.textContent = '还没有用户消息。';
        entry.list.appendChild(empty);
        return;
      }

      const ol = doc.createElement('ol');
      ol.className = 'copilot-chat-outline-ol';
      items.forEach((item, i) => {
        const li = doc.createElement('li');
        li.className = 'copilot-chat-outline-item';
        li.textContent = `${i + 1}. ${item.title}`;
        li.dataset.key = item.key;
        li.addEventListener('click', () => {
          const msgEl = findMsgEl(entry.chatEl, item.key);
          scrollChatTo(entry.chatEl, msgEl);
        });
        ol.appendChild(li);
      });
      entry.list.appendChild(ol);
      this.updateHighlight(entry);
    } catch (e) {
      console.error('[copilot-chat-outline] renderEntry error', e);
    }
  }

  updateHighlight(entry) {
    try {
      if (!entry || !entry.chatEl || !entry.list) return;
      if (this.settings.highlight === false) return;
      const chatEl = entry.chatEl;
      const cRect = chatEl.getBoundingClientRect();
      const centerY = cRect.top + cRect.height / 2;
      const userEls = entry.userEls && entry.userEls.length ? entry.userEls : this.getUserEls(entry);
      let bestKey = null;
      let bestDist = Infinity;
      userEls.forEach((u) => {
        if (!u.el.isConnected) return;
        const r = u.el.getBoundingClientRect();
        const y = r.top + r.height / 2;
        const d = Math.abs(y - centerY);
        if (d < bestDist) { bestDist = d; bestKey = u.key; }
      });
      if (bestKey === entry.activeKey) return;
      entry.activeKey = bestKey;
      entry.list.querySelectorAll('.copilot-chat-outline-item').forEach((li) => {
        li.classList.toggle('is-active', li.dataset.key === bestKey);
      });
    } catch (e) { /* ignore */ }
  }

  toggleLastPanel() {
    const entries = Array.from(this.entries.values());
    if (!entries.length) return;
    let entry = null;
    try {
      const leaf = this.app.workspace.activeLeaf;
      const activeEl = leaf && leaf.view && leaf.view.containerEl;
      if (activeEl) entry = entries.find((e) => activeEl.contains(e.host)) || null;
    } catch (e) { /* ignore */ }
    if (!entry) entry = entries[entries.length - 1];
    this.setEntryOpen(entry, !this.isEntryOpen(entry));
  }
};
