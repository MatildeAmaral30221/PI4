/* =====================================================================
   api.js — funções comuns para falar com a API
   Incluir em todas as páginas ANTES do script da própria página:
     <script src="../js/api.js"></script>
   ===================================================================== */

// Endereço da API. Quando a API estiver online, muda-se só aqui.
const API_URL = 'http://localhost:3000';

// ---------- Sessão (guardada no browser) ----------

function guardarSessao(token, utilizador) {
  localStorage.setItem('token', token);
  localStorage.setItem('utilizador', JSON.stringify(utilizador));
}

function obterToken() {
  return localStorage.getItem('token');
}

function utilizadorAtual() {
  const texto = localStorage.getItem('utilizador');
  return texto ? JSON.parse(texto) : null;
}

function limparSessao() {
  localStorage.removeItem('token');
  localStorage.removeItem('utilizador');
}

// ---------- Pedidos à API ----------

// Faz um pedido à API e devolve os dados da resposta.
//   metodo: 'GET', 'POST', 'PUT', 'PATCH' ou 'DELETE'
//   caminho: por exemplo '/colaboradores' ou '/trabalhos/4'
//   corpo: objeto a enviar (opcional)
// Se a API responder com erro, lança um Error com a mensagem da API.
async function pedidoApi(metodo, caminho, corpo) {
  const opcoes = { method: metodo, headers: {} };

  const token = obterToken();
  if (token) opcoes.headers.Authorization = `Bearer ${token}`;

  if (corpo instanceof FormData) {
    // Envio de ficheiros (ex.: fotografias): o browser trata do formato sozinho
    opcoes.body = corpo;
  } else if (corpo !== undefined) {
    opcoes.headers['Content-Type'] = 'application/json';
    opcoes.body = JSON.stringify(corpo);
  }

  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, opcoes);
  } catch {
    throw new Error('Não foi possível contactar a API. Confirme que está a correr (npm start).');
  }

  const dados = await resposta.json().catch(() => ({}));

  // Sessão expirada ou inválida: volta ao login (página login.html do site público)
  if (resposta.status === 401 && caminho !== '/auth/login') {
    limparSessao();
    window.location.href = URL_LOGIN;
    throw new Error(dados.erro || 'Sessão expirada');
  }

  if (!resposta.ok) {
    const erro = new Error(dados.erro || `Erro ${resposta.status}`);
    erro.detalhes = dados.detalhes || [];
    erro.estado = resposta.status;
    throw erro;
  }

  return dados;
}

// ---------- Endereços das páginas ----------

// Pasta base do backoffice, calculada a partir da localização deste ficheiro.
// Permite criar ligações que funcionam em qualquer subpasta (admin/, colaborador/...).
const BASE_BACKOFFICE = new URL('..', document.currentScript.src).href;

function urlBackoffice(caminho) {
  return BASE_BACKOFFICE + caminho;
}

// Página de login: é uma janela (popup) na página inicial do site público (PI4/index.html)
const URL_LOGIN = new URL('../index.html', BASE_BACKOFFICE).href;

// ---------- Estados: valores da API -> texto e cor no ecrã ----------

// Nomes e cores dos estados — iguais aos do Portal do Cliente (integração)
const ESTADOS_TRABALHO = {
  pendente:    { texto: 'A aguardar aceitação', cor: 'dourado' },
  disponivel:  { texto: 'Aceite',               cor: 'verde' },
  encaminhado: { texto: 'Encaminhado',          cor: 'roxo' },
  em_execucao: { texto: 'Em produção',          cor: 'azul' },
  standby:     { texto: 'Em espera',            cor: 'ambar' },
  finalizado:  { texto: 'Concluído',            cor: 'verde' }
};

// Devolve o HTML de uma etiqueta de estado
function etiquetaEstado(estado) {
  const info = ESTADOS_TRABALHO[estado] || { texto: estado || '—', cor: 'cinza' };
  return `<span class="estado ${info.cor}">${info.texto}</span>`;
}

// ---------- Utilitários ----------

// Evita que texto vindo da base de dados seja interpretado como HTML
function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatarData(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleDateString('pt-PT');
}

function formatarDataHora(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleString('pt-PT', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

function iniciais(nome) {
  return String(nome || '?')
    .split(' ')
    .filter(Boolean)
    .map((parte) => parte[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
