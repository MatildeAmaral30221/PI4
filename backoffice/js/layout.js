/* =====================================================================
   layout.js — menu lateral e barra de topo, iguais em todas as páginas
   Incluir DEPOIS do api.js:
     <script src="../js/api.js"></script>
     <script src="../js/layout.js"></script>

   Na página, o conteúdo fica dentro de:
     <main class="pagina" id="pagina"> ... </main>

   E no script da página chama-se:
     const utilizador = montarLayout({
       titulo: 'Colaboradores',
       paginaAtiva: 'colaboradores',
       perfis: ['administrador']        // quem pode abrir esta página
     });
   ===================================================================== */

// Entradas do menu: id, texto, ícone, caminho (por perfil) e perfis que a veem
const MENU = [
  { id: 'dashboard',     texto: 'Dashboard',     icone: '⌂', caminho: 'dashboard/dashboard.html',         perfis: ['administrador', 'colaborador', 'cliente'] },
  { id: 'clientes',      texto: 'Clientes',      icone: '👥', caminho: 'admin/clientes.html',              perfis: ['administrador'] },
  { id: 'colaboradores', texto: 'Colaboradores', icone: '👤', caminho: 'admin/colaboradores.html',         perfis: ['administrador'] },
  {
    id: 'trabalhos', texto: 'Trabalhos', icone: '📄',
    caminho: { administrador: 'admin/trabalhos.html', colaborador: 'colaborador/trabalhos.html', cliente: 'cliente/trabalhos.html' },
    perfis: ['administrador', 'colaborador', 'cliente']
  },
  { id: 'novo-trabalho', texto: 'Novo trabalho', icone: '＋', caminho: 'cliente/novo-trabalho.html',       perfis: ['cliente'] },
  { id: 'materiais',     texto: 'Materiais',     icone: '⬡', caminho: 'admin/materiais.html',             perfis: ['administrador'] },
  { id: 'permissoes',    texto: 'Permissões',    icone: '🔒', caminho: 'admin/permissoes.html',            perfis: ['administrador'] },
  { id: 'notificacoes',  texto: 'Notificações',  icone: '🔔', caminho: 'notificacoes/notificacoes.html',   perfis: ['administrador', 'colaborador', 'cliente'] },
  { id: 'perfil',        texto: 'Perfil',        icone: '◉', caminho: 'perfil/perfil.html',               perfis: ['colaborador', 'cliente'] },
  { id: 'registos',      texto: 'Registos',      icone: '🗓', caminho: 'admin/registos.html',              perfis: ['administrador'] }
];

const NOME_AREA = {
  administrador: 'Administração',
  colaborador: 'Área do colaborador',
  cliente: 'Portal do cliente'
};

const NOME_PERFIL = {
  administrador: 'Administrador',
  colaborador: 'Colaborador',
  cliente: 'Cliente'
};

function caminhoDoMenu(item, perfil) {
  return typeof item.caminho === 'string' ? item.caminho : item.caminho[perfil];
}

function montarLayout({ titulo, paginaAtiva, perfis }) {
  // 1. Tem de haver sessão iniciada
  const utilizador = utilizadorAtual();
  if (!obterToken() || !utilizador) {
    window.location.href = urlBackoffice('index.html');
    throw new Error('Sem sessão');
  }

  // 2. O perfil tem de poder abrir esta página
  if (perfis && !perfis.includes(utilizador.perfil)) {
    window.location.href = urlBackoffice('dashboard/dashboard.html');
    throw new Error('Sem permissão para esta página');
  }

  const perfil = utilizador.perfil;
  const conteudo = document.getElementById('pagina');

  // 3. Menu lateral
  const ligacoes = MENU
    .filter((item) => item.perfis.includes(perfil))
    .map((item) => `
      <a href="${urlBackoffice(caminhoDoMenu(item, perfil))}" class="${item.id === paginaAtiva ? 'ativo' : ''}">
        <span>${item.icone}</span><span>${item.texto}</span>
        ${item.id === 'notificacoes' ? '<span class="contador escondido" id="contador-notificacoes"></span>' : ''}
      </a>`)
    .join('');

  const portal = document.createElement('div');
  portal.className = 'portal';
  portal.innerHTML = `
    <aside class="sidebar">
      <a class="logo" href="${urlBackoffice('dashboard/dashboard.html')}">
        <img src="${urlBackoffice('img/lab-logo.png')}" alt="LAB Catarina Domingos"
             onerror="this.replaceWith(Object.assign(document.createElement('span'), { textContent: 'LAB' }))">
      </a>
      <div class="area">${NOME_AREA[perfil] || ''}</div>
      <nav>${ligacoes}</nav>
      <button class="sair" id="botao-sair">↪ Terminar sessão</button>
    </aside>
    <div class="conteudo-principal">
      <header class="topo">
        <div>
          <small>${NOME_AREA[perfil] || ''}</small>
          <h1>${escaparHtml(titulo)}</h1>
        </div>
        <div class="utilizador">
          <a class="sino" href="${urlBackoffice('notificacoes/notificacoes.html')}" title="Notificações">🔔<i class="escondido" id="ponto-notificacoes"></i></a>
          <div class="avatar">${escaparHtml(iniciais(utilizador.nome))}</div>
          <div class="nome"><b>${escaparHtml(utilizador.nome)}</b><span>${NOME_PERFIL[perfil] || perfil}</span></div>
        </div>
      </header>
    </div>`;

  // 4. Move o conteúdo da página para dentro da estrutura
  portal.querySelector('.conteudo-principal').appendChild(conteudo);
  document.body.prepend(portal);
  document.title = `${titulo} · LAB Catarina Domingos`;

  // 5. Terminar sessão
  document.getElementById('botao-sair').addEventListener('click', () => {
    limparSessao();
    window.location.href = urlBackoffice('index.html');
  });

  // 6. Número de notificações por ler (se falhar, não faz mal)
  pedidoApi('GET', '/notificacoes/contagem')
    .then(({ por_ler }) => {
      if (por_ler > 0) {
        const contador = document.getElementById('contador-notificacoes');
        if (contador) {
          contador.textContent = por_ler;
          contador.classList.remove('escondido');
        }
        document.getElementById('ponto-notificacoes').classList.remove('escondido');
      }
    })
    .catch(() => {});

  return utilizador;
}
