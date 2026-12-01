/* painel fora do Claude: troca as capacidades do Claude (dados, arquivos, conexões) pelo Supabase,
   e só abre depois do login do e-mail da dona */
(function () {
  'use strict';
  window.__ADMIN__ = true;
  const SUPA_URL = 'https://jreymxpeijygbtawfksp.supabase.co';
  const SUPA_KEY = 'sb_publishable_y5bUqwAB0mm_hkkXm6taAQ_DdEvqfRl';
  const DONA = 'eduardasoligo11@gmail.com';
  const BUCKET = 'painel';
  const T = 'painel_docs';

  const sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'painel-duda' },
  });
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- login ---------- */
  let liberar; const pronto = new Promise(r => { liberar = r; });
  const gate = document.createElement('div'); gate.id = 'login-gate';
  gate.innerHTML = '<div class="lg-box"><div class="lg-mark">duda soligo<span>.</span></div><p class="lg-sub">abrindo o painel</p><div class="lg-wait"></div></div>';
  document.body.appendChild(gate);
  let modo = 'senha';
  function telaLogin(msg, enviado) {
    const form = modo === 'senha'
      ? `<form id="lg-form" data-modo="senha"><label for="lg-email">teu e-mail</label><input id="lg-email" type="email" autocomplete="username" inputmode="email" value="${esc(DONA)}" required><label for="lg-senha">senha</label><input id="lg-senha" type="password" autocomplete="current-password" required><button class="lg-btn" type="submit">entrar</button></form><button class="lg-link" data-lg="link">ainda não tenho senha · entrar por link no e-mail</button>`
      : `<form id="lg-form" data-modo="link"><label for="lg-email">teu e-mail</label><input id="lg-email" type="email" autocomplete="email" inputmode="email" value="${esc(DONA)}" required><button class="lg-btn" type="submit">mandar link de acesso</button></form><button class="lg-link" data-lg="senha">entrar com senha</button>`;
    gate.innerHTML = `<div class="lg-box">
      <div class="lg-mark">duda soligo<span>.</span></div>
      <p class="lg-sub">painel · lida e vida pessoal</p>
      ${enviado ? `<p class="lg-ok">mandei um link pra <b>${esc(DONA)}</b>. abre o e-mail <b>neste aparelho</b> e toca em entrar. cada link funciona uma vez só.</p><button class="lg-link" data-lg="senha">voltar</button>` : form}
      <p class="lg-msg" role="alert">${esc(msg || '')}</p></div>`;
    if (!gate.isConnected) document.body.appendChild(gate);
  }
  gate.addEventListener('submit', async e => {
    e.preventDefault();
    const email = (document.getElementById('lg-email').value || '').trim().toLowerCase();
    if (email !== DONA) { telaLogin('esse painel só abre com o e-mail da dona.'); return; }
    const btn = gate.querySelector('.lg-btn'); btn.disabled = true;
    if (e.target.dataset.modo === 'senha') {
      btn.textContent = 'entrando…';
      const { error } = await sb.auth.signInWithPassword({ email, password: document.getElementById('lg-senha').value });
      if (error) telaLogin(/invalid|credentials/i.test(error.message) ? 'senha errada, ou tu ainda não criou uma. pra criar, entra uma vez pelo link e toca em "senha" no menu.' : `não deu pra entrar: ${error.message}`);
      return;
    }
    btn.textContent = 'mandando…';
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false } });
    if (error) { telaLogin(/rate|seconds|limit/i.test(error.message) ? 'o e-mail de acesso só pode ser mandado 2 vezes por hora. espera um pouco, ou entra com senha num aparelho onde já criou uma.' : `não deu pra mandar o link: ${error.message}`); return; }
    telaLogin('', true);
  });
  gate.addEventListener('click', e => { const b = e.target.closest('[data-lg]'); if (!b) return; modo = b.dataset.lg === 'link' ? 'link' : 'senha'; telaLogin(''); });
  async function checar(session) {
    if (!session) { telaLogin(''); return; }
    const email = String((session.user && session.user.email) || '').toLowerCase();
    if (email !== DONA) { await sb.auth.signOut(); telaLogin('esse painel só abre com o e-mail da dona.'); return; }
    gate.remove(); liberar(true);
  }
  sb.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_OUT') { location.reload(); return; } if (session) checar(session); });
  sb.auth.getSession().then(({ data }) => {
    if (/access_token=|error_description=/.test(location.hash)) { if (/error_description=/.test(location.hash)) telaLogin('o link expirou ou já foi usado. pede outro.'); history.replaceState(null, '', location.pathname); }
    checar(data.session);
  });
  window.painelSair = () => sb.auth.signOut();
  /* senha: criada pela própria dona, já logada, pra entrar nos outros aparelhos sem e-mail */
  window.painelSenha = () => {
    const ov = document.createElement('div'); ov.id = 'login-gate'; ov.className = 'lg-senha';
    ov.innerHTML = `<div class="lg-box"><div class="lg-mark">senha<span>.</span></div><p class="lg-sub">pra entrar nos outros aparelhos</p>
      <form><label for="nv1">nova senha</label><input id="nv1" type="password" autocomplete="new-password" minlength="8" required>
      <label for="nv2">repete a senha</label><input id="nv2" type="password" autocomplete="new-password" minlength="8" required>
      <button class="lg-btn" type="submit">salvar senha</button></form><button class="lg-link" data-x>cancelar</button><p class="lg-msg" role="alert"></p></div>`;
    document.body.appendChild(ov);
    const msg = t => { ov.querySelector('.lg-msg').textContent = t; };
    ov.querySelector('[data-x]').onclick = () => ov.remove();
    ov.querySelector('form').onsubmit = async ev => {
      ev.preventDefault();
      const a = ov.querySelector('#nv1').value, b = ov.querySelector('#nv2').value;
      if (a.length < 8) return msg('usa pelo menos 8 caracteres.');
      if (a !== b) return msg('as duas senhas não batem.');
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) return msg(`não deu pra salvar: ${error.message}`);
      ov.querySelector('.lg-box').innerHTML = '<div class="lg-mark">pronto<span>.</span></div><p class="lg-ok" style="margin-top:20px">senha salva. nos outros aparelhos, entra com teu e-mail e essa senha.</p><button class="lg-link" data-x>fechar</button>';
      ov.querySelector('[data-x]').onclick = () => ov.remove();
    };
  };

  /* ---------- dados (mesma interface do db do Claude) ---------- */
  const cols = {};
  const erro = e => ({ code: /JWT|auth|permission|RLS|policy/i.test((e && e.message) || '') ? 'revoked' : 'unavailable', message: (e && e.message) || '' });
  function col(name) {
    if (!cols[name]) cols[name] = { map: new Map(), subs: new Set(), loaded: false, loading: null };
    return cols[name];
  }
  function emitir(name) {
    const c = col(name);
    const docs = [...c.map.entries()].map(([id, dados]) => ({ id, exists: true, data: () => dados }));
    const snap = { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: !c.loaded, hasPendingWrites: false } };
    c.subs.forEach(s => { try { s.next(snap); } catch (_) { } });
  }
  async function carregar(name) {
    const c = col(name);
    if (c.loading) return c.loading;
    c.loading = (async () => {
      let de = 0; const passo = 1000;
      for (;;) {
        const { data, error } = await sb.from(T).select('id,dados').eq('colecao', name).range(de, de + passo - 1);
        if (error) throw erro(error);
        data.forEach(r => c.map.set(r.id, r.dados));
        if (data.length < passo) break; de += passo;
      }
      c.loaded = true; emitir(name);
    })();
    return c.loading.catch(e => { c.loading = null; c.subs.forEach(s => s.error && s.error(e)); });
  }
  let canal = null;
  function ouvir() {
    if (canal) return;
    canal = sb.channel('painel-docs').on('postgres_changes', { event: '*', schema: 'public', table: T }, p => {
      const row = p.eventType === 'DELETE' ? p.old : p.new; if (!row || !row.colecao) return;
      const c = cols[row.colecao]; if (!c) return;
      if (p.eventType === 'DELETE') c.map.delete(row.id); else c.map.set(row.id, row.dados);
      emitir(row.colecao);
    }).subscribe();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Object.keys(cols).forEach(n => { cols[n].loading = null; carregar(n); }); });
  }
  const db = {
    collection(name) {
      return {
        doc(id) {
          return {
            async set(dados) {
              const c = col(name); const antes = c.map.get(id);
              c.map.set(id, dados); emitir(name);
              const { error } = await sb.from(T).upsert({ colecao: name, id, dados, atualizado_em: new Date().toISOString() });
              if (error) { if (antes === undefined) c.map.delete(id); else c.map.set(id, antes); emitir(name); throw erro(error); }
            },
            async update(parte) { const atual = col(name).map.get(id) || {}; return this.set({ ...atual, ...parte }); },
            async delete() {
              const c = col(name); const antes = c.map.get(id);
              c.map.delete(id); emitir(name);
              const { error } = await sb.from(T).delete().eq('colecao', name).eq('id', id);
              if (error) { if (antes !== undefined) c.map.set(id, antes); emitir(name); throw erro(error); }
            },
            async get() { await carregar(name); const d = col(name).map.get(id); return { id, exists: d !== undefined, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } }; },
          };
        },
        onSnapshot(next, error) {
          const c = col(name); const s = { next, error }; c.subs.add(s);
          ouvir(); if (c.loaded) emitir(name); else carregar(name);
          return () => c.subs.delete(s);
        },
      };
    },
    doc(path) { const [c, id] = path.split('/'); return db.collection(c).doc(id); },
  };

  /* ---------- arquivos: bucket privado, link assinado na hora de mostrar ---------- */
  const urls = new Map();
  async function resolver(ref) {
    if (urls.has(ref)) return urls.get(ref);
    const p = (async () => {
      if (ref.startsWith('sb:')) {
        const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(ref.slice(3), 60 * 60 * 12);
        if (error) throw error; return data.signedUrl;
      }
      const id = ref.replace('/_blob/', '');
      const { data, error } = await sb.rpc('painel_blob', { p_id: id });
      if (error || !data) throw error || new Error('sem arquivo');
      const bin = atob(data.b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([u8], { type: data.mime }));
    })();
    urls.set(ref, p); p.catch(() => urls.delete(ref));
    return p;
  }
  const precisa = v => typeof v === 'string' && (v.startsWith('sb:') || v.startsWith('/_blob/'));
  function trocarImgs(raiz) {
    const imgs = raiz.querySelectorAll ? raiz.querySelectorAll('img') : [];
    [...(raiz.tagName === 'IMG' ? [raiz] : []), ...imgs].forEach(img => {
      const ref = img.getAttribute('src'); if (!precisa(ref)) return;
      img.removeAttribute('src'); img.dataset.ref = ref;
      resolver(ref).then(u => { if (img.dataset.ref === ref) img.src = u; }).catch(() => { img.alt = img.alt || 'imagem indisponível'; });
    });
  }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) trocarImgs(n); }))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    const ref = a.getAttribute('href'); if (!precisa(ref)) return;
    e.preventDefault(); const w = window.open('', '_blank');
    resolver(ref).then(u => { if (w) w.location = u; else location.href = u; }).catch(() => { if (w) w.close(); });
  }, true);
  const assets = {
    async upload(file) {
      const ext = ((file.name || '').match(/\.([a-z0-9]{1,6})$/i) || [, 'bin'])[1].toLowerCase();
      const path = `${new Date().toISOString().slice(0, 7)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (error) throw error;
      return { id: path, url: 'sb:' + path };
    },
  };

  /* ---------- conexões: só a área do cliente por enquanto ---------- */
  const mcp = {
    async callTool(server, tool, input) {
      if (server === 'Supabase' && tool === 'execute_sql') {
        const { data, error } = await sb.rpc('painel_portal', { p_sql: input.query });
        if (error) throw { code: 'tool_error', message: error.message };
        return { payload: data };
      }
      throw { code: 'admin_pendente', message: 'ainda não ligado nesta versão' };
    },
    invalidate() { },
  };

  window.claude = {
    use(name) {
      return pronto.then(() => ({ db, assets, mcp, sample: null })[name] || null);
    },
  };
})();
