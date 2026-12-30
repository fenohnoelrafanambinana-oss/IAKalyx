(() => {
  const STORAGE_KEY = 'kalyx_chats_v2';
  const MIN_INPUT_HEIGHT = 36;
  const MAX_INPUT_HEIGHT = 110;

  const headerTitle = document.getElementById('chat-header-title');
  const listCurrent = document.getElementById('list-current-chats');
  const listPast = document.getElementById('list-past-chats');
  const messagesEl = document.getElementById('chat-messages');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const pdfListEl = document.getElementById('pdf-list');
  const pdfCountEl = document.getElementById('pdf-count');
  const pdfUpload = document.getElementById('pdf-upload');
  const btnNewChat = document.getElementById('btn-new-chat');
  const btnToggleSearch = document.getElementById('btn-toggle-search');
  const searchBox = document.getElementById('sidebar-search-box');
  const searchInput = document.getElementById('rechercher');
  const sidebar = document.getElementById('sidebar');
  const header = document.getElementById('header');
  const main = document.getElementById('main');
  const toggle = document.getElementById('header-toggle');

  if (!form || !input || !messagesEl || !pdfListEl) return;

  const defaultChats = [
    { id: 'chat-1', title: 'Nouvelle discussion', section: 'current', activePdf: null, pdfs: [], messages: [] }
  ];

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.chats) && saved.chats.length) return saved;
    } catch {}
    return { activeChatId: defaultChats[0].id, chats: defaultChats };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function getActiveChat() {
    return state.chats.find(c => c.id === state.activeChatId) || state.chats[0];
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html || '';
    return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function normalizeText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function tokenizeQuery(query) {
    return normalizeText(query)
      .split(/\s+/)
      .map(t => t.trim())
      .filter(Boolean);
  }

  function highlightTerms(text, tokens) {
    if (!tokens.length) return escapeHtml(text);
    const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
    const normText = normalizeText(text);
    if (!tokens.some(t => normText.includes(t))) return escapeHtml(text);

    // Surlignage insensible aux accents via correspondance de caractères
    let out = '';
    let i = 0;
    const lower = text.toLowerCase();
    while (i < text.length) {
      let matchedLen = 0;
      for (const tok of tokens) {
        const sliceNorm = normalizeText(text.slice(i, i + tok.length + 4));
        if (sliceNorm.startsWith(tok)) {
          // Trouver la longueur exacte dans la chaîne originale
          let acc = '';
          let len = 0;
          while (i + len < text.length && normalizeText(acc).length < tok.length) {
            acc += text[i + len];
            len++;
          }
          if (normalizeText(acc) === tok) {
            matchedLen = Math.max(matchedLen, len);
          }
        }
      }
      if (matchedLen > 0) {
        out += `<mark class="sidebar__mark">${escapeHtml(text.slice(i, i + matchedLen))}</mark>`;
        i += matchedLen;
      } else {
        out += escapeHtml(text[i]);
        i++;
      }
    }
    return out || escapeHtml(text).replace(pattern, '<mark class="sidebar__mark">$1</mark>');
  }

  function matchChatQuery(chat, tokens) {
    if (!tokens.length) return { matched: true, snippet: '' };

    const titleNorm = normalizeText(chat.title);
    const pdfsNorm = normalizeText((chat.pdfs || []).join(' '));
    const messageTexts = (chat.messages || []).map(m => (m.html ? stripHtml(m.text) : String(m.text || '')));
    const combinedNorm = `${titleNorm} ${pdfsNorm} ${normalizeText(messageTexts.join(' '))}`;

    const allFound = tokens.every(tok => combinedNorm.includes(tok));
    if (!allFound) return { matched: false, snippet: '' };

    // Trouver le meilleur extrait dans les messages
    const matchingMsg = messageTexts.find(txt => {
      const n = normalizeText(txt);
      return tokens.some(tok => n.includes(tok));
    });

    let snippet = '';
    if (matchingMsg) {
      const n = normalizeText(matchingMsg);
      const firstTok = tokens.find(tok => n.includes(tok));
      const idx = firstTok ? Math.max(0, n.indexOf(firstTok) - 24) : 0;
      const rawSlice = matchingMsg.slice(idx, idx + 85);
      snippet = (idx > 0 ? '…' : '') + rawSlice + (idx + 85 < matchingMsg.length ? '…' : '');
    }

    return { matched: true, snippet };
  }

  function resizeInput() {
    input.style.height = `${MIN_INPUT_HEIGHT}px`;
    const nextHeight = Math.min(Math.max(input.scrollHeight, MIN_INPUT_HEIGHT), MAX_INPUT_HEIGHT);
    input.style.height = `${nextHeight}px`;
  }

  function deleteChat(chatId) {
    const idx = state.chats.findIndex(c => c.id === chatId);
    if (idx === -1) return;

    state.chats.splice(idx, 1);

    if (!state.chats.length) {
      const fallback = {
        id: `chat-${Date.now()}`,
        title: 'Nouvelle discussion',
        section: 'current',
        activePdf: null,
        pdfs: [],
        messages: []
      };
      state.chats.push(fallback);
      state.activeChatId = fallback.id;
    } else if (state.activeChatId === chatId) {
      const nextChat = state.chats[idx] || state.chats[idx - 1] || state.chats[0];
      state.activeChatId = nextChat.id;
    }

    renderAll();
  }

  function renderSidebar(query = '') {
    if (!listCurrent || !listPast) return;
    const tokens = tokenizeQuery(query);
    listCurrent.innerHTML = '';
    listPast.innerHTML = '';

    let countCurrent = 0;
    let countPast = 0;

    state.chats.forEach(chat => {
      const res = matchChatQuery(chat, tokens);
      if (!res.matched) return;

      const isActive = chat.id === state.activeChatId;
      const link = document.createElement('a');
      link.href = `#${chat.id}`;
      link.className = `sidebar__link${isActive ? ' active-link' : ''}`;
      if (isActive) link.setAttribute('aria-current', 'page');

      const titleHtml = highlightTerms(chat.title, tokens);
      const snippetHtml = res.snippet
        ? `<small class="sidebar__snippet">${highlightTerms(res.snippet, tokens)}</small>`
        : '';

      link.innerHTML = `
        <i class="${isActive ? 'ri-chat-3-fill' : 'ri-chat-3-line'}" aria-hidden="true"></i>
        <div class="sidebar__link-main">
          <span>${titleHtml}</span>
          ${snippetHtml}
        </div>
        <button type="button" class="sidebar__delete" title="Supprimer la discussion" aria-label="Supprimer la discussion">
          <i class="ri-delete-bin-6-line" aria-hidden="true"></i>
        </button>
      `;

      link.addEventListener('click', (e) => {
        if (e.target.closest('.sidebar__delete')) return;
        e.preventDefault();
        switchChat(chat.id);
      });

      const delBtn = link.querySelector('.sidebar__delete');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          deleteChat(chat.id);
        });
      }

      if (isActive) {
        listCurrent.appendChild(link);
        countCurrent++;
      } else {
        listPast.appendChild(link);
        countPast++;
      }
    });

    if (tokens.length) {
      if (!countCurrent) listCurrent.innerHTML = `<p class="sidebar__empty">Aucune correspondance</p>`;
      if (!countPast) listPast.innerHTML = `<p class="sidebar__empty">Aucune correspondance</p>`;
    }
  }

  function renderHeader(chat) {
    if (headerTitle) headerTitle.textContent = chat.title;
    document.title = `Kalyx -- ${chat.title}`;
  }

  function renderMessages(chat) {
    messagesEl.innerHTML = '';
    if (!chat.messages.length) {
      messagesEl.innerHTML = `<div class="kalyx__empty"><i class="ri-sparkling-2-fill"></i><h4>Nouvelle discussion</h4><p>Importe un PDF ou pose directement ta question.</p></div>`;
      return;
    }

    chat.messages.forEach(msg => {
      const wrap = document.createElement('div');
      wrap.className = `msg msg--${msg.role}`;
      if (msg.role === 'ai') {
        wrap.innerHTML = `<div class="msg__avatar"><i class="ri-sparkling-2-fill"></i></div><div class="msg__bubble">${msg.html ? msg.text : escapeHtml(msg.text)}</div>`;
      } else {
        const bubble = document.createElement('div');
        bubble.className = 'msg__bubble';
        bubble.textContent = msg.text;
        wrap.appendChild(bubble);
      }
      messagesEl.appendChild(wrap);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderPdfs(chat) {
    pdfListEl.innerHTML = '';
    if (pdfCountEl) pdfCountEl.textContent = chat.pdfs.length;

    chat.pdfs.forEach(pdfName => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pdf__item${chat.activePdf === pdfName ? ' active' : ''}`;
      btn.dataset.pdf = pdfName;
      btn.innerHTML = `<i class="fa-solid fa-file-pdf"></i><span class="pdf__name"></span><i class="ri-check-line pdf__check"></i><span class="pdf__remove" title="Retirer ce PDF" role="button" aria-label="Retirer"><i class="ri-close-line"></i></span>`;
      btn.querySelector('.pdf__name').textContent = pdfName;
      pdfListEl.appendChild(btn);
    });
  }

  function renderAll() {
    const chat = getActiveChat();
    if (!chat) return;
    state.activeChatId = chat.id;
    renderHeader(chat);
    renderSidebar(searchInput ? searchInput.value : '');
    renderMessages(chat);
    renderPdfs(chat);
    saveState();
  }

  function switchChat(chatId) {
    state.activeChatId = chatId;
    renderAll();
    if (window.matchMedia('(max-width: 1149px)').matches && sidebar) {
      sidebar.classList.remove('show-sidebar');
      if (header) header.classList.remove('left-pd');
      if (main) main.classList.remove('left-pd');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }
  }

  async function callApi(url, options) {
    const r = await fetch(url, options);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Erreur du serveur.');
    return data;
  }

  function addAiMessage(chat, text) {
    chat.messages.push({ role: 'ai', text });
    if (chat.id === state.activeChatId) renderMessages(chat);
    saveState();
  }

  async function askQuestion(chat, question) {
    const documentId = (chat.docs || {})[chat.activePdf];
    if (!documentId) return addAiMessage(chat, 'Importe d’abord un PDF avec le bouton +.');
    showTyping();
    try {
      const d = await callApi('ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_id: documentId, question })
      });
      removeTyping();
      addAiMessage(chat, `${d.answer} (${chat.activePdf}, pages consultées : ${d.pages.join(', ')})`);
    } catch (err) {
      removeTyping();
      addAiMessage(chat, err.message);
    }
  }

  async function uploadPdf(chat, file) {
    const body = new FormData();
    body.append('file', file);
    showTyping();
    try {
      const d = await callApi('upload', { method: 'POST', body });
      chat.docs = { ...chat.docs, [file.name]: d.document_id };
      if (!chat.pdfs.includes(file.name)) chat.pdfs.push(file.name);
      chat.activePdf = file.name;
      removeTyping();
      if (chat.id === state.activeChatId) renderPdfs(chat);
      addAiMessage(chat, `${file.name} est prêt. Pose ta question.`);
    } catch (err) {
      removeTyping();
      addAiMessage(chat, `${file.name} : ${err.message}`);
    }
  }

  function showTyping() {
    const wrap = document.createElement('div');
    wrap.className = 'msg msg--ai';
    wrap.id = 'typing-indicator';
    wrap.innerHTML = `<div class="msg__avatar"><i class="ri-sparkling-2-fill"></i></div><div class="msg__bubble"><div class="msg__typing"><span></span><span></span><span></span></div></div>`;
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function removeTyping() {
    const el = document.getElementById('typing-indicator');
    if (el) el.remove();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question) return;

    const chat = getActiveChat();
    if (chat.title === 'Nouvelle discussion') {
      chat.title = question.length > 42 ? `${question.slice(0, 42)}...` : question;
    }

    chat.messages.push({ role: 'user', text: question });
    input.value = '';
    resizeInput();
    renderAll();
    askQuestion(chat, question);
  });

  input.addEventListener('input', resizeInput);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  pdfListEl.addEventListener('click', (e) => {
    const chat = getActiveChat();
    const removeBtn = e.target.closest('.pdf__remove');
    if (removeBtn) {
      e.stopPropagation();
      const pdfName = removeBtn.closest('.pdf__item').dataset.pdf;
      chat.pdfs = chat.pdfs.filter(p => p !== pdfName);
      if (chat.activePdf === pdfName) chat.activePdf = chat.pdfs[0] || null;
      renderPdfs(chat);
      saveState();
      return;
    }

    const btn = e.target.closest('.pdf__item');
    if (!btn) return;
    chat.activePdf = btn.dataset.pdf;
    renderPdfs(chat);
    saveState();
  });

  if (pdfUpload) {
    pdfUpload.addEventListener('change', async () => {
      const chat = getActiveChat();
      const files = Array.from(pdfUpload.files);
      pdfUpload.value = '';
      for (const file of files) await uploadPdf(chat, file);
    });
  }

  if (btnNewChat) {
    btnNewChat.addEventListener('click', () => {
      const newChat = {
        id: `chat-${Date.now()}`,
        title: 'Nouvelle discussion',
        section: 'current',
        activePdf: null,
        pdfs: [],
        messages: []
      };
      state.chats.unshift(newChat);
      state.activeChatId = newChat.id;
      renderAll();
      resizeInput();
      input.focus();
    });
  }

  if (btnToggleSearch && searchBox && searchInput) {
    btnToggleSearch.addEventListener('click', () => {
      const isHidden = searchBox.hidden;
      searchBox.hidden = !isHidden;
      if (!searchBox.hidden) {
        searchInput.focus();
      } else {
        searchInput.value = '';
        renderSidebar('');
      }
    });

    searchInput.addEventListener('input', () => {
      renderSidebar(searchInput.value);
    });
  }

  renderAll();
  resizeInput();
})();
