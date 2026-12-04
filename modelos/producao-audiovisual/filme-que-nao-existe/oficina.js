const tela = document.querySelector('#quadro');
const contexto = tela.getContext('2d', { alpha: false });
const acervo = document.querySelector('#acervo');
const acervoExtra = document.querySelector('#acervo-extra');
const foto = document.querySelector('#foto');
const corte = document.querySelector('#corte');
const comparar = document.querySelector('#comparar');
const marcador = document.querySelector('#marcador');
const titulo = document.querySelector('#titulo');
const estado = document.querySelector('#estado');
const vazio = document.querySelector('#vazio');
const inverter = document.querySelector('#inverter');
const assistir = document.querySelector('#assistir');
const baixar = document.querySelector('#baixar');
const reiniciar = document.querySelector('#reiniciar');
const dialogo = document.querySelector('#confirmacao');
const posicoes = [document.querySelector('#primeiro'), document.querySelector('#segundo')];
const CORTE_ORIGINAL = 2600;
const DURACAO_PLANOS = 5200;
const DURACAO_TITULO = 2800;
const podeGravar = typeof tela.captureStream === 'function' && typeof MediaRecorder !== 'undefined';

let planos = [null, null];
let posicao = 0;
let exibindo = false;

const imagens = [];
const importadas = [];

function adicionarImagem({ nome, src }, grupo) {
  const imagem = new Image();
  imagem.src = src;
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'fonte';
  const miniatura = document.createElement('img');
  miniatura.src = src;
  miniatura.alt = '';
  const texto = document.createElement('span');
  texto.textContent = nome;
  botao.append(miniatura, texto);
  grupo.append(botao);

  const fonte = { nome, imagem, botao };
  botao.addEventListener('click', () => escolher(fonte));
  imagens.push(fonte);
  return fonte;
}

ACERVO.forEach((imagem) => adicionarImagem(imagem, acervo));
ACERVO_EXTRA.forEach((imagem) => adicionarImagem(imagem, acervoExtra));

function informar(texto) {
  if (estado.textContent !== texto) estado.textContent = texto;
}

function atualizarControles() {
  const doisPlanos = planos.every(Boolean);
  posicoes.forEach((botao, indice) => {
    botao.disabled = exibindo;
    botao.setAttribute('aria-pressed', String(posicao === indice));
    botao.querySelector('strong').textContent = planos[indice]?.nome ?? 'Escolher';
  });
  imagens.forEach(({ botao }, indice) => {
    botao.disabled = exibindo;
    botao.setAttribute('aria-pressed', String(planos[posicao] === imagens[indice]));
    botao.setAttribute('aria-disabled', String(planos[1 - posicao] === imagens[indice]));
  });
  const etapa = doisPlanos
    ? ['As duas imagens do trailer.', 'Use Plano 1 ou Plano 2 para escolher qual imagem trocar.']
    : posicao === 0
      ? ['Escolha a primeira imagem.', 'Essa imagem abre o trailer.']
      : ['Escolha a segunda imagem.', 'O que muda quando essa imagem vem depois?'];
  document.querySelector('#selecao').textContent = etapa[0];
  document.querySelector('#ajuda').textContent = etapa[1];
  assistir.disabled = exibindo || !planos.some(Boolean);
  inverter.disabled = exibindo || !doisPlanos;
  baixar.disabled = exibindo || !podeGravar || !doisPlanos || !titulo.value.trim();
  baixar.title = podeGravar ? '' : 'Para baixar o vídeo, abra a oficina no Google Chrome.';
  reiniciar.disabled = exibindo || (!planos.some(Boolean) && !titulo.value.trim());
  titulo.readOnly = exibindo;
  corte.disabled = exibindo;
  foto.disabled = exibindo;
  comparar.disabled = exibindo || !doisPlanos || !titulo.value.trim() || Number(corte.value) === CORTE_ORIGINAL;
}

function limparTela(cor = '#1a1917') {
  contexto.fillStyle = cor;
  contexto.fillRect(0, 0, tela.width, tela.height);
}

function mostrarImagem(fonte, progresso = 0) {
  vazio.hidden = true;
  const escala = (1 + .065 * progresso) * Math.max(
    tela.width / fonte.imagem.naturalWidth,
    tela.height / fonte.imagem.naturalHeight
  );
  const largura = fonte.imagem.naturalWidth * escala;
  const altura = fonte.imagem.naturalHeight * escala;
  contexto.drawImage(fonte.imagem, (tela.width - largura) / 2, (tela.height - altura) / 2, largura, altura);
}

async function conferirImagem(fonte) {
  try {
    await fonte.imagem.decode();
    if (!exibindo && planos.includes(fonte)) mostrarImagem(fonte);
  } catch {
    informar('A imagem não abriu. Confira se você extraiu a pasta toda do ZIP.');
  }
}

async function escolher(fonte) {
  if (exibindo) return;
  if (planos[1 - posicao] === fonte) {
    informar('Essa imagem já está no outro plano. Escolha uma diferente.');
    return;
  }
  planos[posicao] = fonte;
  const primeiro = posicao === 0;
  if (!planos[1 - posicao]) posicao = 1 - posicao;
  atualizarControles();
  if (planos.every(Boolean)) {
    informar(titulo.value.trim() ? 'Assista e confira o que as duas imagens fazem imaginar.' : 'Dê um título ao filme e clique em Assistir.');
  } else {
    informar(primeiro ? 'Primeira imagem escolhida. Escolha a segunda ou assista ao primeiro plano.' : 'Segunda imagem escolhida. Agora escolha a imagem que abre a história.');
  }
  await fonte.imagem.decode().then(() => {
    if (!exibindo && planos.includes(fonte)) mostrarImagem(fonte);
  }).catch(() => informar('A imagem não abriu. Confira se você extraiu a pasta toda do ZIP.'));
}

function mostrarTitulo(texto) {
  limparTela('#211e1b');
  contexto.textAlign = 'center';
  contexto.textBaseline = 'middle';
  contexto.font = 'bold 78px Arial, sans-serif';
  const maiusculas = texto.toLocaleUpperCase('pt-BR');
  const palavras = maiusculas.split(/\s+/);
  let linhas = [maiusculas];
  if (contexto.measureText(maiusculas).width > 760 && palavras.length > 1) {
    const opcoes = palavras.slice(1).map((_, indice) => [
      palavras.slice(0, indice + 1).join(' '),
      palavras.slice(indice + 1).join(' ')
    ]);
    const largura = (opcao) => Math.max(...opcao.map((linha) => contexto.measureText(linha).width));
    linhas = opcoes.reduce((a, b) => largura(a) <= largura(b) ? a : b);
  }

  const centro = tela.width / 2;
  const topo = tela.height / 2 - (linhas.length - 1) * 46;
  contexto.fillStyle = '#ed6661';
  contexto.fillRect(centro - 34, topo - 78, 68, 6);
  contexto.fillStyle = '#f7f1e8';
  linhas.forEach((linha, indice) => contexto.fillText(linha, centro, topo + indice * 92, 760));
}

function partes(primeiroCorte = Number(corte.value)) {
  const duracoes = planos.every(Boolean)
    ? [primeiroCorte, DURACAO_PLANOS - primeiroCorte]
    : [CORTE_ORIGINAL];
  const cenas = planos.filter(Boolean).map((fonte, indice) => ({
    duracao: duracoes[indice],
    mostrar: (progresso) => mostrarImagem(fonte, progresso)
  }));
  const texto = titulo.value.trim();
  if (cenas.length === 2 && texto) cenas.push({ duracao: DURACAO_TITULO, mostrar: () => mostrarTitulo(texto) });
  return cenas;
}

function animar(cenas) {
  const inicio = performance.now();

  return new Promise((resolve, reject) => {
    function quadro(agora) {
      if (document.hidden) {
        reject(new Error('Mantenha a oficina aberta na tela até o vídeo terminar.'));
        return;
      }
      const tempo = Math.max(0, agora - inicio);
      let local = tempo;
      for (const cena of cenas) {
        if (local < cena.duracao) {
          cena.mostrar(local / cena.duracao);
          requestAnimationFrame(quadro);
          return;
        }
        local -= cena.duracao;
      }
      cenas.at(-1).mostrar(1);
      resolve();
    }

    requestAnimationFrame(quadro);
  });
}

function gravar(cenas) {
  const formato = ['video/webm;codecs=vp8', 'video/webm'].find((tipo) => MediaRecorder.isTypeSupported(tipo));
  if (!formato) throw new Error('Abra a oficina no Google Chrome para baixar o vídeo.');
  const fluxo = tela.captureStream(24);
  const pedacos = [];
  try {
    const gravador = new MediaRecorder(fluxo, { mimeType: formato, videoBitsPerSecond: 2300000 });
    const arquivo = new Promise((resolve, reject) => {
      gravador.ondataavailable = ({ data }) => {
        if (data.size) pedacos.push(data);
      };
      gravador.onstop = () => resolve(new Blob(pedacos, { type: 'video/webm' }));
      gravador.onerror = () => reject(new Error('A gravação parou. Tente baixar o vídeo novamente.'));
    });
    gravador.start();
    const imagem = animar(cenas).finally(() => {
      if (gravador.state !== 'inactive') gravador.stop();
    });
    return Promise.all([arquivo, imagem]).then(([video]) => video)
      .finally(() => fluxo.getTracks().forEach((faixa) => faixa.stop()));
  } catch (erro) {
    fluxo.getTracks().forEach((faixa) => faixa.stop());
    throw erro;
  }
}

function salvar(video) {
  if (!video.size) throw new Error('O vídeo ficou vazio. Tente baixar novamente.');
  const endereco = URL.createObjectURL(video);
  const nome = titulo.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const link = document.createElement('a');
  link.href = endereco;
  const sufixo = { 1400: '-corte-cedo', 3800: '-corte-tarde' }[corte.value] ?? '';
  link.download = (nome || 'meu-trailer') + sufixo + '.webm';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60000);
}

function rotular(texto) {
  marcador.textContent = texto;
  marcador.hidden = !texto;
}

async function compararRitmo(alternativa) {
  rotular('A · Corte original');
  informar('A · Veja quando entra o Plano 2 no corte original.');
  await animar(partes(CORTE_ORIGINAL));
  await new Promise((resolve) => setTimeout(resolve, 550));
  const nome = corte.selectedOptions[0].textContent;
  rotular('B · ' + nome);
  informar('B · Compare a atenção que cada imagem recebe.');
  await animar(alternativa);
  informar('Qual corte ajuda seu filme? Escolha em Ritmo do corte e baixe a versão que quiser usar.');
}

async function exibir(modo) {
  exibindo = true;
  atualizarControles();
  informar(modo === 'baixar' ? 'Gerando o vídeo enquanto o trailer passa. Deixe esta aba aberta.' : 'Reproduzindo…');

  try {
    await Promise.all(planos.filter(Boolean).map(({ imagem }) => imagem.decode()));
    const cenas = partes();
    cenas[0].mostrar(0);
    if (modo === 'baixar') {
      const video = await gravar(cenas);
      salvar(video);
      informar('Vídeo enviado para downloads. Abra o arquivo para conferir.');
    } else if (modo === 'comparar') {
      await compararRitmo(cenas);
    } else {
      await animar(cenas);
      informar(cenas.length === 3
        ? 'Se o título fechou a ideia, clique em Baixar vídeo. Se quiser testar, inverta a ordem ou troque o título.'
        : 'Você já pode montar os dois planos e fechar com um título.');
    }
  } catch (erro) {
    informar(erro.name === 'EncodingError' ? 'Confira se você extraiu a pasta toda do ZIP.' : erro.message);
  } finally {
    rotular('');
    exibindo = false;
    atualizarControles();
  }
}

async function importarFoto() {
  const arquivo = foto.files[0];
  foto.value = '';
  if (!arquivo || exibindo) return;
  exibindo = true;
  atualizarControles();
  informar('Abrindo a foto neste computador…');
  const endereco = URL.createObjectURL(arquivo);
  let fonte;
  try {
    const imagem = new Image();
    imagem.src = endereco;
    await imagem.decode();
    const limite = Math.min(1, 1280 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    const quadro = document.createElement('canvas');
    quadro.width = Math.max(1, Math.round(imagem.naturalWidth * limite));
    quadro.height = Math.max(1, Math.round(imagem.naturalHeight * limite));
    const pincel = quadro.getContext('2d');
    pincel.fillStyle = '#211e1b';
    pincel.fillRect(0, 0, quadro.width, quadro.height);
    pincel.drawImage(imagem, 0, 0, quadro.width, quadro.height);
    fonte = adicionarImagem({
      nome: 'Foto própria ' + (importadas.length + 1),
      src: quadro.toDataURL('image/jpeg', .91)
    }, acervoExtra);
    importadas.push(fonte);
  } catch {
    informar('A foto não abriu. Escolha um arquivo JPG, PNG ou WebP.');
  } finally {
    URL.revokeObjectURL(endereco);
    exibindo = false;
    atualizarControles();
  }
  if (fonte) escolher(fonte);
}

posicoes.forEach((botao, indice) => {
  botao.addEventListener('click', () => {
    posicao = indice;
    atualizarControles();
    if (planos[indice]) conferirImagem(planos[indice]);
  });
});
inverter.addEventListener('click', () => {
  planos.reverse();
  atualizarControles();
  conferirImagem(planos[0]);
  informar('A ordem mudou. Clique em Assistir para testar como começa agora.');
});
titulo.addEventListener('input', () => {
  atualizarControles();
  if (planos.every(Boolean)) {
    informar(titulo.value.trim()
      ? 'Clique em Assistir para conferir o trailer com esse título.'
      : 'Dê um título ao filme e clique em Assistir.');
  }
});
corte.addEventListener('change', () => {
  atualizarControles();
  if (planos.every(Boolean) && titulo.value.trim()) {
    informar(Number(corte.value) === CORTE_ORIGINAL
      ? 'Clique em Assistir para conferir o corte original.'
      : 'Clique em Comparar cortes para ver a troca mais cedo ou mais tarde.');
  }
});
foto.addEventListener('change', importarFoto);
assistir.addEventListener('click', () => exibir('assistir'));
baixar.addEventListener('click', () => exibir('baixar'));
comparar.addEventListener('click', () => exibir('comparar'));
reiniciar.addEventListener('click', () => {
  dialogo.returnValue = 'cancelar';
  dialogo.showModal();
});
dialogo.addEventListener('close', () => {
  if (dialogo.returnValue !== 'nova') return;
  planos = [null, null];
  posicao = 0;
  titulo.value = '';
  corte.value = String(CORTE_ORIGINAL);
  document.querySelectorAll('.etapa[open]').forEach((etapa) => { etapa.open = false; });
  for (const fonte of importadas.splice(0)) {
    fonte.botao.remove();
    imagens.splice(imagens.indexOf(fonte), 1);
  }
  limparTela();
  vazio.hidden = false;
  atualizarControles();
  informar('Escolha uma imagem para assistir ao primeiro plano.');
  imagens[0].botao.focus();
});

limparTela();
atualizarControles();
