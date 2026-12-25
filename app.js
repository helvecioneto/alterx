(() => {
  const $ = id => document.getElementById(id);
  const SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const BEMOL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  // O navegador pode bloquear o armazenamento (aba anônima): o site segue funcionando sem ele.
  const guarda = {
    ler(k, padrao) { try { return JSON.parse(localStorage.getItem('alterx:' + k)) ?? padrao; } catch { return padrao; } },
    por(k, v) { try { localStorage.setItem('alterx:' + k, JSON.stringify(v)); return true; } catch { return false; } }
  };
  let letras = guarda.ler('letras', {}), tons = guarda.ler('tons', {}), bpms = guarda.ler('bpms', {});
  const chave = m => m.s;

  function transpor(acorde, n) {
    if (!n) return acorde;
    return acorde.replace(/(^|\/)([A-G])([#b]?)/g, (_, antes, nota, acid) => {
      const i = Math.max(SUST.indexOf(nota + acid), BEMOL.indexOf(nota + acid));
      return antes + (acid === 'b' ? BEMOL : SUST)[(i + n + 120) % 12];
    });
  }

  function el(tag, props, ...filhos) { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; }

  const botao = (texto, onclick, props = {}) => el('button', { type: 'button', textContent: texto, onclick, ...props });
  const link = (texto, href) => el('a', { textContent: texto, href, target: '_blank', rel: 'noopener' });

  /* Metrônomo único: ligar em uma música desliga na anterior. */
  let ctx, relogio = 0, proxima = 0, batida = 0, tocando = null;
  function agendar() {
    while (proxima < ctx.currentTime + .12) {
      const o = ctx.createOscillator(), g = ctx.createGain(), forte = batida % 4 === 0, dona = tocando;
      o.frequency.value = forte ? 1500 : 1000;
      g.gain.setValueAtTime(.5, proxima); g.gain.exponentialRampToValueAtTime(.001, proxima + .05);
      o.connect(g).connect(ctx.destination); o.start(proxima); o.stop(proxima + .06);
      setTimeout(() => { if (tocando === dona) { dona.luz.className = forte ? 'luz um' : 'luz bate'; setTimeout(() => { dona.luz.className = 'luz'; }, 90); } }, (proxima - ctx.currentTime) * 1000);
      proxima += 60 / tocando.bpm; batida++;
    }
  }
  function parar() {
    clearInterval(relogio); relogio = 0;
    if (tocando) { tocando.metro.setAttribute('aria-pressed', 'false'); tocando.luz.className = 'luz'; }
    tocando = null;
  }
  function metronomo(c) {
    const mesma = tocando === c; parar();
    if (mesma || !c.bpm) return;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
    tocando = c; batida = 0; proxima = ctx.currentTime + .06; relogio = setInterval(agendar, 25);
    c.metro.setAttribute('aria-pressed', 'true');
  }

  // Cifra colada precisa de letra monoespaçada para os acordes caírem no lugar certo.
  const ACORDE = '[A-G][#b]?(?:m|maj|sus|dim|add|\\d|°)*(?:\\/[A-G][#b]?)?';
  const LINHA_DE_ACORDES = new RegExp('^\\s*' + ACORDE + '(?:\\s+' + ACORDE + ')+\\s*$', 'm');

  function cartao(m, i) {
    const k = chave(m), busca = encodeURIComponent(m.t + ' ' + m.a), c = { m, i, toques: [] };
    c.bpm = bpms[k] || m.bpm[0] || 0;

    const tom = el('dd'), bpm = el('dd'), semitons = el('span', { ariaLive: 'polite' }), partes = el('ol', { className: 'partes' });
    c.luz = el('i', { className: 'luz', ariaHidden: 'true' });
    c.metro = el('button', { type: 'button', onclick: () => metronomo(c) }, c.luz, 'Metrônomo');
    c.metro.setAttribute('aria-pressed', 'false');
    const outroTempo = botao('', () => { mudarBpm(m.bpm.find(b => b !== c.bpm)); });

    function pintarAcordes() {
      const n = tons[k] || 0;
      tom.textContent = transpor(m.tom, n);
      semitons.textContent = n ? (n > 0 ? '+' : '\u2212') + Math.abs(n) + (Math.abs(n) > 1 ? ' semitons' : ' semitom') : 'Tom original';
      partes.replaceChildren(...m.partes.map(([nome, seq, obs]) => {
        const linha = el('p', { className: 'seq' });
        seq.split(/\s+/).forEach(a => linha.append(a === ';' ? el('span', { className: 'corte' }) : el('span', { textContent: transpor(a, n) }), ' '));
        return el('li', {}, el('h4', { textContent: nome }), linha, ...(obs ? [el('p', { className: 'obs', textContent: obs })] : []));
      }));
    }
    function mudarTom(d) {
      let n = (tons[k] || 0) + d;
      if (n > 6) n = -5; if (n < -6) n = 5;
      tons[k] = n; guarda.por('tons', tons); pintarAcordes();
    }
    function mudarBpm(v) {
      c.bpm = v; bpm.textContent = v || 'Use o Tap'; c.metro.disabled = !v;
      const outro = m.bpm.length > 1 && m.bpm.find(b => b !== v);
      outroTempo.hidden = !outro; outroTempo.textContent = 'Ir para ' + outro;
    }
    function tap() {
      const agora = performance.now(), t = c.toques;
      if (t.length && agora - t[t.length - 1] > 2000) t.length = 0;
      t.push(agora); if (t.length > 6) t.shift();
      if (t.length < 3) { bpm.textContent = 'Continue'; return; }
      const v = Math.round(60000 * (t.length - 1) / (agora - t[0]));
      if (v < 40 || v > 240) return;
      bpms[k] = v; guarda.por('bpms', bpms); mudarBpm(v);
    }

    const texto = el('pre', { tabIndex: 0 }), editar = botao('', abrirForm);
    texto.setAttribute('aria-label', 'Letra de ' + m.t);
    const vazio = el('p', { className: 'vazio', textContent: 'Abra a letra no link, copie e cole aqui. Ela fica só neste aparelho.' });
    const campo = el('textarea', { rows: 12, spellcheck: false, id: 'campo' + i });
    const form = el('form', { hidden: true, onsubmit: salvar }, el('label', { htmlFor: campo.id, textContent: 'Letra ou cifra completa' }), campo,
      el('div', { className: 'fila' }, el('button', { type: 'submit', className: 'forte', textContent: 'Salvar letra' }), botao('Cancelar', pintarLetra)));
    function pintarLetra() {
      const v = letras[k] || '';
      form.hidden = true; editar.hidden = false; texto.hidden = !v; vazio.hidden = !!v;
      texto.textContent = v; texto.className = LINHA_DE_ACORDES.test(v) ? 'cifra' : '';
      editar.textContent = v ? 'Editar letra' : 'Colar letra';
    }
    function abrirForm() { campo.value = letras[k] || ''; form.hidden = false; editar.hidden = texto.hidden = vazio.hidden = true; campo.focus(); }
    function salvar(e) {
      e.preventDefault();
      const v = campo.value.replace(/\s+$/, '');
      if (v) letras[k] = v; else delete letras[k];
      const ok = guarda.por('letras', letras);
      pintarLetra(); editar.focus();
      if (!ok) alert('O navegador não deixou guardar. A letra some quando você fechar a página.');
    }
    c.pintarLetra = pintarLetra;

    const dado = (nome, valor, cls = '') => el('div', { className: cls }, el('dt', { textContent: nome }), valor);
    c.no = el('article', { className: 'musica', id: 'm' + (i + 1), tabIndex: -1 },
      el('header', {},
        el('div', {}, el('p', { className: 'artista', textContent: m.a }), el('h2', {}, el('span', { textContent: i + 1 }), ' ' + m.t)),
        el('dl', {}, dado('Tom', tom), dado('BPM', bpm), dado('Afinação', el('dd', { textContent: m.af || AFINACAO }), 'larga'))),
      el('div', { className: 'fila ferramentas' },
        el('div', { className: 'transpor', role: 'group', ariaLabel: 'Mudar o tom' },
          botao('\u2212', () => mudarTom(-1), { ariaLabel: 'Descer meio tom' }), semitons, botao('+', () => mudarTom(1), { ariaLabel: 'Subir meio tom' })),
        c.metro, botao('Tap', tap, { ariaLabel: 'Tap: bata no botão para marcar o andamento' }), outroTempo),
      el('div', { className: 'corpo' },
        el('section', {}, el('h3', { textContent: 'Acordes' }), partes,
          ...(m.ordem ? [el('p', { className: 'ordem', textContent: 'Ordem: ' + m.ordem + '.' })] : []),
          ...(m.aviso ? [el('p', { className: 'aviso', textContent: m.aviso })] : []),
          ...(m.dica ? [el('p', { textContent: m.dica })] : [])),
        el('section', { className: 'letra' }, el('div', { className: 'letraTopo' }, el('h3', { textContent: 'Letra' }), editar), vazio, texto, form,
          el('div', { className: 'fila links' }, link('Abrir letra', 'https://www.letras.mus.br/?q=' + busca),
            link('Abrir cifra completa', m.cifra || 'https://www.cifraclub.com.br/?q=' + busca), link('Ouvir no Spotify', 'https://open.spotify.com/track/' + m.s)))));
    pintarAcordes(); mudarBpm(c.bpm); pintarLetra();
    return c;
  }

  const cartoes = MUSICAS.map(cartao);
  $('musicas').append(...cartoes.map(c => c.no));

  /* Índice */
  const itens = MUSICAS.map((m, i) => el('a', { href: '#m' + (i + 1) }, el('i', { textContent: i + 1 }), el('span', {}, m.t, el('small', { textContent: m.a + ', ' + m.tom }))));
  $('indice').querySelector('ol').append(...itens.map(a => el('li', {}, a)));
  const abrir = v => { document.body.classList.toggle('aberto', v); $('abrirIndice').setAttribute('aria-expanded', v); $('abrirIndice').textContent = v ? 'Fechar' : 'Músicas'; };
  $('abrirIndice').onclick = () => abrir(!document.body.classList.contains('aberto'));
  $('indice').addEventListener('click', e => { if (e.target.closest('a')) abrir(false); });

  /* A música na tela marca o índice e troca o desenho do fundo. */
  let atual = -1;
  function marcar(i) {
    if (i === atual) return;
    itens[atual]?.removeAttribute('aria-current'); atual = i;
    const a = itens[i]; if (!a) return;
    a.setAttribute('aria-current', 'true');
    const caixa = $('indice'); if (caixa.offsetParent !== null || getComputedStyle(caixa).display !== 'none') caixa.scrollTop = a.offsetTop - caixa.clientHeight / 2;
    Fundo.set(i, cartoes[i].bpm);
  }
  const olho = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) marcar(cartoes.findIndex(c => c.no === e.target)); }), { rootMargin: '-35% 0px -60% 0px' });
  cartoes.forEach(c => olho.observe(c.no));
  olho.observe($('inicio'));
  Fundo.set(0, 82);

  addEventListener('keydown', e => {
    if (e.key === 'Escape') abrir(false);
    if (e.target.closest?.('textarea, pre') || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    e.preventDefault(); location.hash = 'm' + (Math.max(0, Math.min(MUSICAS.length - 1, atual + d)) + 1);
  });

  const pintarFundo = () => { $('fundo').textContent = Fundo.paused ? 'Mover fundo' : 'Pausar fundo'; $('fundo').setAttribute('aria-pressed', Fundo.paused); };
  $('fundo').onclick = () => { Fundo.pause(!Fundo.paused); pintarFundo(); }; pintarFundo();

  $('baixar').onclick = () => {
    if (!Object.keys(letras).length) { $('msg').textContent = 'Ainda não há letra colada neste aparelho.'; return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify({ alterx: 1, letras })], { type: 'application/json' }));
    el('a', { href: url, download: 'alterx-letras.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $('carregar').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text()), ids = new Set(MUSICAS.map(chave));
      const novas = Object.entries(d.letras).filter(([k, v]) => ids.has(k) && typeof v === 'string');
      letras = { ...letras, ...Object.fromEntries(novas) }; guarda.por('letras', letras);
      cartoes.forEach(c => c.pintarLetra()); $('msg').textContent = novas.length + ' letras carregadas.';
    } catch { $('msg').textContent = 'Este arquivo não é de letras da AlterX.'; }
  };

  /* A tela não apaga durante o show, quando o aparelho permite. */
  const acesa = async () => { try { if (!document.hidden) await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } };
  document.addEventListener('visibilitychange', acesa); acesa();

  // As músicas são criadas aqui, então o link direto (#m12) precisa rolar depois.
  if (/^#m\d+$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
