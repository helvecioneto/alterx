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

  // Acordes citados nas observações. O "A" fica de fora porque ali é sempre artigo.
  const noTexto = (t, n) => t.replace(/(?<![\wÀ-ú])(?!A(?![\w#]))[A-G][#b]?(?:m|sus)?\d*(?:\/[A-G][#b]?)?(?![\wÀ-ú#])/g, x => transpor(x, n));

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

  /* Cifra colada: linha de acordes em cima da linha de letra. Cada palavra leva o seu acorde,
     então a linha quebra no celular sem desalinhar. */
  const ACORDE = /^\(?[A-G][#b]?(?:m|M|maj|min|sus|dim|aug|add|\d|[#b+°ºø()-])*(?:\/(?:[A-G][#b]?|\d+))?\)?$/;
  const ENFEITE = /^(?:[|%.\-–]+|\(?\d*x\d*\)?|\[[^\]]*\]|[A-Za-zÀ-ú]+:)$/;
  function linhaDeAcordes(l) {
    const ps = l.trim().split(/\s+/).filter(Boolean);
    return ps.some(p => ACORDE.test(p)) && ps.every(p => ACORDE.test(p) || ENFEITE.test(p));
  }
  const acordesDa = (l, n) => [...l.matchAll(/\S+/g)].map(x => ({ pos: x.index, txt: ACORDE.test(x[0]) ? transpor(x[0].replace(/^\(/, ''), n) : x[0], ac: ACORDE.test(x[0]), abre: ACORDE.test(x[0]) && x[0][0] === '(' }))
    .map(x => ({ ...x, txt: (x.abre ? '(' : '') + x.txt }));

  function montarCifra(texto, n) {
    const ls = texto.replace(/\t/g, '    ').split('\n'), saida = [];
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      if (!l.trim()) { saida.push(el('div', { className: 'vao' })); continue; }
      if (/^[A-Ga-g]?[#b]?\s*\|[-\dhpbxr/\\~|() ]{6,}/.test(l.trim())) { saida.push(el('div', { className: 'tab', textContent: l })); continue; }
      if (!linhaDeAcordes(l)) { saida.push(el('div', { className: /^\s*\[.*\]\s*$/.test(l) ? 'rotulo' : 'verso', textContent: l.trim() })); continue; }
      const acs = acordesDa(l, n), prox = ls[i + 1];
      if (prox === undefined || !prox.trim() || linhaDeAcordes(prox) || /^\s*\[.*\]\s*$/.test(prox) || /^\s*[A-Ga-g]?\s*\|-/.test(prox)) {
        saida.push(el('div', { className: 'so' }, ...acs.flatMap(x => [el(x.ac ? 'b' : 'span', { textContent: x.txt }), ' ']))); continue;
      }
      i++;
      const letra = prox.padEnd(l.length + 1), cortes = new Set([0]);
      for (const x of letra.matchAll(/\S+/g)) cortes.add(x.index);
      acs.forEach(x => { if (letra[x.pos] === ' ') { cortes.add(x.pos); if (letra[x.pos + 1] !== ' ') cortes.delete(x.pos + 1); } });
      const cs = [...cortes].sort((p, q) => p - q), linha = el('div', { className: 'par' });
      cs.forEach((ini, k) => {
        const fim = cs[k + 1] ?? letra.length, dentro = acs.filter(x => x.pos >= ini && x.pos < fim);
        const pedaco = k === cs.length - 1 ? letra.slice(ini).trimEnd() : letra.slice(ini, fim);
        if (!dentro.length && !pedaco) return;
        const cima = el('span', { className: 'cima' }); let col = 0;
        dentro.forEach(x => { const vao = Math.max(x.pos - ini - col, col ? 1 : 0); cima.append(' '.repeat(vao), el(x.ac ? 'b' : 'span', { textContent: x.txt })); col += vao + x.txt.length; });
        // O acorde pode passar por cima da palavra vizinha, desde que não encoste no próximo acorde.
        const seguinte = acs.find(x => x.pos >= fim);
        if (!seguinte || seguinte.pos - ini > col) cima.classList.add('livre'); else cima.append(' ');
        linha.append(el('span', { className: 'pal' }, cima, el('span', { textContent: pedaco || ' ' })));
      });
      saida.push(linha);
    }
    return saida;
  }

  function cartao(m, i) {
    const k = chave(m), busca = encodeURIComponent(m.t + ' ' + m.a), c = { m, i, toques: [] };
    c.bpm = bpms[k] || m.bpm[0] || 0;

    const tom = el('b', { ariaLive: 'polite' }), bpm = el('b'), semitons = el('small'), partes = el('ol', { className: 'partes' });
    c.luz = el('i', { className: 'luz', ariaHidden: 'true' });
    c.metro = el('button', { type: 'button', onclick: () => metronomo(c) }, c.luz, 'Metrônomo');
    c.metro.setAttribute('aria-pressed', 'false');
    const outroTempo = botao('', () => { mudarBpm(m.bpm.find(b => b !== c.bpm)); });

    const ordem = el('p', { className: 'ordem' });
    function pintarAcordes() {
      const n = tons[k] || 0;
      if (m.ordem) ordem.textContent = 'Ordem: ' + noTexto(m.ordem, n) + '.';
      tom.textContent = transpor(m.tom, n);
      semitons.textContent = n ? (n > 0 ? '+' : '\u2212') + Math.abs(n) : '';
      partes.replaceChildren(...m.partes.map(([nome, seq, obs]) => {
        const linha = el('p', { className: 'seq' });
        seq.split(/\s+/).forEach(a => linha.append(a === ';' ? el('span', { className: 'corte' }) : el('span', { textContent: transpor(a, n) }), ' '));
        return el('li', {}, el('h4', { textContent: nome }), linha, ...(obs ? [el('p', { className: 'obs', textContent: noTexto(obs, n) })] : []));
      }));
    }
    function mudarTom(d) {
      let n = (tons[k] || 0) + d;
      if (n > 6) n = -5; if (n < -6) n = 5;
      tons[k] = n; guarda.por('tons', tons); pintarAcordes(); if (form.hidden) pintarLetra();
    }
    function mudarBpm(v) {
      c.bpm = v; bpm.textContent = v ? v + ' BPM' : 'BPM no Tap'; c.metro.disabled = !v;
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

    const urlCifra = 'https://www.cifraclub.com.br/' + m.c + '/', urlLetra = 'https://www.letras.mus.br/?q=' + busca;
    const texto = el('div', { className: 'cifra' }), recado = el('p', { className: 'recado' });
    recado.setAttribute('role', 'status');
    const editar = botao('Editar', abrirForm), porTexto = botao('Colar texto', abrirForm);
    const cheia = botao('Tela cheia', () => telaCheia(document.body.classList.contains('palco') ? null : c));
    // A cifra é a própria página do Cifra Club, aberta ao vivo. Nada dela é copiado para este site.
    const quadro = c.quadro = el('div', { className: 'quadro' });
    c.cheia = cheia;
    c.modo = 'cifra';
    c.montar = () => {
      const video = c.modo === 'video';
      if (quadro.hidden || quadro.querySelector('iframe')) return;
      if (!navigator.onLine) { quadro.replaceChildren(el('p', { textContent: 'Sem internet. Volta sozinho quando houver sinal.' })); return; }
      quadro.replaceChildren(
        el('p', { textContent: video ? 'Abrindo o vídeo. Se demorar, toque no nome do canal, logo abaixo.' : 'Abrindo a cifra. Se demorar, toque em Cifra Club, logo acima.' }),
        video ? el('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + m.v[0] + '?rel=0&playsinline=1', title: 'Vídeo de guitarra de ' + m.t, allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin' })
          : el('iframe', { src: urlCifra, title: 'Cifra de ' + m.t + ' no Cifra Club', allow: 'autoplay; fullscreen; encrypted-media' }));
    };
    const TIPO = { tab: 'Música inteira com tablatura', aula: 'Aula por partes, com tablatura', sem: 'Música inteira, sem tablatura na tela' };
    const verCifra = botao('Cifra', () => trocar('cifra')), verVideo = botao(m.v?.[1] === 'sem' ? 'Vídeo' : 'Vídeo com tab', () => trocar('video'));
    verVideo.hidden = !m.v;
    const credito = el('p', { className: 'credito' }, ...(m.v ? [TIPO[m.v[1]] + '. Canal: ', link(m.v[2], 'https://www.youtube.com/watch?v=' + m.v[0])] : []));
    function trocar(modo) { if (modo !== c.modo) c.desmontar(); c.modo = modo; pintarLetra(); c.montar(); }
    c.desmontar = () => quadro.replaceChildren();
    const campo = el('textarea', { rows: 16, spellcheck: false, id: 'campo' + i });
    const form = el('form', { hidden: true, onsubmit: e => { e.preventDefault(); salvar(campo.value); } }, el('label', { htmlFor: campo.id, textContent: 'Letra com cifra' }), campo,
      el('div', { className: 'fila' }, el('button', { type: 'submit', className: 'forte', textContent: 'Salvar' }), botao('Cancelar', pintarLetra)));
    function pintarLetra() {
      const v = letras[k] || '';
      const video = c.modo === 'video', colado = !!v && !video;
      form.hidden = true; editar.hidden = texto.hidden = !colado; porTexto.hidden = !!v || video; cheia.hidden = quadro.hidden = colado;
      credito.hidden = !video; quadro.classList.toggle('filme', video); recado.textContent = '';
      verCifra.setAttribute('aria-pressed', !video); verVideo.setAttribute('aria-pressed', video);
      if (colado) c.desmontar(); else if (c.perto) c.montar();
      texto.replaceChildren(...(v ? montarCifra(v, tons[k] || 0) : []));
      c.no?.classList.toggle('cheia', !!v); contar();
    }
    function abrirForm() { campo.value = letras[k] || ''; form.hidden = false; editar.hidden = porTexto.hidden = cheia.hidden = texto.hidden = quadro.hidden = credito.hidden = true; campo.focus(); }
    function salvar(v) {
      v = v.replace(/\r/g, '').replace(/^\s*\n|\s+$/g, '');
      if (v) letras[k] = v; else delete letras[k];
      const ok = guarda.por('letras', letras);
      pintarLetra(); (v ? editar : c.no).focus({ preventScroll: true });
      if (!ok) recado.textContent = 'O navegador não deixou guardar. A letra some quando você fechar a página.';
    }
    c.pintarLetra = pintarLetra;

    c.no = el('article', { className: 'musica', id: 'm' + (i + 1), tabIndex: -1 },
      el('header', {}, el('h2', {}, el('span', { textContent: i + 1 }), ' ' + m.t), el('p', { className: 'artista', textContent: m.a })),
      el('div', { className: 'mini' },
        el('div', { className: 'transpor', role: 'group', ariaLabel: 'Tom' }, 'Tom ',
          botao('\u2212', () => mudarTom(-1), { ariaLabel: 'Descer meio tom' }), tom, semitons, botao('+', () => mudarTom(1), { ariaLabel: 'Subir meio tom' })),
        bpm, c.metro, botao('Tap', tap, { ariaLabel: 'Tap: bata no botão para marcar o andamento' }), outroTempo,
        el('span', { textContent: m.af || AFINACAO }),
        el('span', { className: 'links' }, link('Letra', urlLetra), link('Cifra Club', urlCifra), link('Spotify', 'https://open.spotify.com/track/' + m.s))),
      el('div', { className: 'corpo' },
        el('section', { className: 'resumo' }, el('h3', { textContent: 'Acordes por parte' }), partes,
          ...(m.ordem ? [ordem] : []),
          ...(m.aviso ? [el('p', { className: 'aviso', textContent: m.aviso })] : []),
          ...(m.dica ? [el('p', { textContent: m.dica })] : [])),
        el('section', { className: 'letra', ariaLabel: 'Cifra e vídeo' }, el('div', { className: 'letraTopo' }, el('div', { className: 'fila', role: 'group', ariaLabel: 'O que mostrar' }, verCifra, verVideo), el('div', { className: 'fila' }, cheia, porTexto, editar)), recado, quadro, credito, texto, form,
          el('a', { className: 'proxima', href: '#m' + ((i + 1) % MUSICAS.length + 1), textContent: i + 1 < MUSICAS.length ? 'Próxima: ' + MUSICAS[i + 1].t : 'Voltar para a primeira' }))));
    pintarAcordes(); mudarBpm(c.bpm); pintarLetra();
    return c;
  }

  const contar = () => { const n = MUSICAS.filter(m => letras[chave(m)]).length; $('quantas').textContent = n + ' de ' + MUSICAS.length + ' músicas com texto colado neste aparelho.'; };
  const cartoes = MUSICAS.map(cartao);
  $('musicas').append(...cartoes.map(c => c.no));

  /* Só as cifras perto da tela ficam abertas; as mais antigas fecham para poupar o aparelho. */
  const abertas = [];
  const perto = new IntersectionObserver(es => es.forEach(e => {
    const c = cartoes.find(x => x.quadro === e.target); c.perto = e.isIntersecting; clearTimeout(c.espera);
    if (!c.perto) return;
    c.espera = setTimeout(() => {
      c.montar(); const j = abertas.indexOf(c); if (j >= 0) abertas.splice(j, 1); abertas.push(c);
      while (abertas.length > 2) { const k = abertas.findIndex(x => !x.perto); if (k < 0) break; abertas.splice(k, 1)[0].desmontar(); }
    }, 350);
  }), { rootMargin: '0px' });
  cartoes.forEach(c => perto.observe(c.quadro));
  addEventListener('online', () => cartoes.forEach(c => c.perto && c.montar()));

  let noPalco = null;
  function telaCheia(c) {
    if (noPalco) { noPalco.no.classList.remove('cheio'); noPalco.cheia.textContent = 'Tela cheia'; }
    noPalco = c; document.body.classList.toggle('palco', !!c);
    if (c) { c.montar(); c.no.classList.add('cheio'); c.cheia.textContent = 'Fechar'; }
  }
  addEventListener('hashchange', () => telaCheia(null));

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
    if (e.key === 'Escape') { abrir(false); telaCheia(null); }
    if (e.target.closest?.('textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    e.preventDefault(); location.hash = 'm' + (Math.max(0, Math.min(MUSICAS.length - 1, atual + d)) + 1);
  });

  const pintarFundo = () => { $('fundo').textContent = Fundo.paused ? 'Mover fundo' : 'Pausar fundo'; $('fundo').setAttribute('aria-pressed', Fundo.paused); };
  $('fundo').onclick = () => { Fundo.pause(!Fundo.paused); pintarFundo(); }; pintarFundo();

  $('baixar').onclick = () => {
    if (!Object.keys(letras).length) { $('msg').textContent = 'Ainda não há texto colado neste aparelho.'; return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify({ alterx: 1, letras })], { type: 'application/json' }));
    el('a', { href: url, download: 'alterx-letras.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $('carregar').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text()), ids = new Set(MUSICAS.map(chave));
      const novas = Object.entries(d.letras).filter(([k, v]) => ids.has(k) && typeof v === 'string');
      letras = { ...letras, ...Object.fromEntries(novas) }; guarda.por('letras', letras);
      cartoes.forEach(c => c.pintarLetra()); $('msg').textContent = novas.length + ' textos carregados.';
    } catch { $('msg').textContent = 'Este arquivo não é da AlterX.'; }
  };

  /* A tela não apaga durante o show, quando o aparelho permite. */
  const acesa = async () => { try { if (!document.hidden) await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } };
  document.addEventListener('visibilitychange', acesa); acesa();

  // As músicas são criadas aqui, então o link direto (#m12) precisa rolar depois.
  if (/^#m\d+$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
