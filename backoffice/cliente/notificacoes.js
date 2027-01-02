// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';

const token = localStorage.getItem('token');

let todasNotificacoes = [];

const listaNotificacoes = document.getElementById('notifications-list');
const mensagemNotificacoes = document.getElementById('notifications-message');


// =====================================
// 2. TERMINAR SESSÃO
// =====================================

function terminarSessao() {

    localStorage.removeItem('token');
    localStorage.removeItem('utilizador');

    window.location.replace('../../index.html');
}

document.getElementById('logout')
    .addEventListener('click', terminarSessao);


// =====================================
// 3. PEDIDOS À API
// =====================================

async function pedidoApi(metodo, caminho) {

    const resposta = await fetch(`${API_URL}${caminho}`, {
        method: metodo,
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const dados = await resposta.json().catch(() => ({}));

    if (resposta.status === 401) {
        terminarSessao();
        throw new Error('A sua sessão expirou.');
    }

    if (!resposta.ok) {
        throw new Error(
            dados.erro || 'Não foi possível realizar a operação.'
        );
    }

    return dados;
}


// =====================================
// 4. VERIFICAR SESSÃO
// =====================================

async function verificarSessao() {

    if (!token) {
        terminarSessao();
        return;
    }

    try {

        const dados = await pedidoApi('GET', '/auth/me');

        const utilizador = dados.utilizador || dados;

        if (utilizador.perfil !== 'cliente') {
            terminarSessao();
            return;
        }

        const cliente = await pedidoApi('GET', '/clientes/me');

        apresentarCliente(cliente);

        await carregarNotificacoes();

    } catch (erro) {

        console.error('Erro de autenticação:', erro);

        mostrarMensagem(erro.message, 'erro');
    }
}


// =====================================
// 5. APRESENTAR DADOS DO CLIENTE
// =====================================

function apresentarCliente(cliente) {

    const nome = cliente.nome_entidade || 'Cliente';

    document.getElementById('client-name').textContent = nome;

    const iniciais = nome
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(parte => parte.charAt(0))
        .join('')
        .toUpperCase();

    document.getElementById('user-avatar').textContent = iniciais;
}


// =====================================
// 6. FORMATAR DATA
// =====================================

function formatarDataHora(valor) {

    if (!valor) return 'Data não disponível';

    const data = new Date(valor);

    if (isNaN(data.getTime())) return 'Data não disponível';

    return data.toLocaleString('pt-PT', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}


// =====================================
// 7. TIPOS DE NOTIFICAÇÃO
// =====================================

function obterIcone(tipo) {

    const icones = {

        trabalho_aceite: 'check-circle',
        trabalho_atualizado: 'refresh-cw',

        nota_cliente: 'message-square',
        nova_nota: 'message-square',

        trabalho_concluido: 'check-check',
        trabalho_finalizado: 'check-check',

        trabalho_encaminhado: 'arrow-right',
        trabalho_standby: 'pause-circle',

        prazo_alterado: 'calendar-clock',
        data_limite_alterada: 'calendar-clock',

        mensagem_respondida: 'message-circle',

        outro: 'bell'
    };

    return icones[tipo] || 'bell';
}


function obterTitulo(tipo) {

    const titulos = {

        trabalho_aceite: 'Trabalho aceite',
        trabalho_atualizado: 'Trabalho atualizado',

        nota_cliente: 'Nova nota do laboratório',
        nova_nota: 'Nova nota do laboratório',

        trabalho_concluido: 'Trabalho concluído',
        trabalho_finalizado: 'Trabalho finalizado',

        trabalho_encaminhado: 'Trabalho encaminhado',
        trabalho_standby: 'Trabalho em espera',

        prazo_alterado: 'Prazo atualizado',
        data_limite_alterada: 'Data limite atualizada',

        mensagem_respondida: 'Mensagem respondida',

        outro: 'Notificação do laboratório'
    };

    return titulos[tipo] || 'Notificação do laboratório';
}


// =====================================
// 8. MOSTRAR MENSAGENS
// =====================================

function mostrarMensagem(texto, tipo) {

    mensagemNotificacoes.hidden = false;
    mensagemNotificacoes.className = `notifications-message ${tipo}`;
    mensagemNotificacoes.textContent = texto;
}


function esconderMensagem() {

    mensagemNotificacoes.hidden = true;
    mensagemNotificacoes.textContent = '';
}


// =====================================
// 9. ATUALIZAR CONTADORES
// =====================================

async function atualizarContadores() {

    try {

        const dados = await pedidoApi(
            'GET',
            '/notificacoes/contagem'
        );

        const porLer = Number(dados.por_ler) || 0;

        const total = todasNotificacoes.length;

        const lidas = todasNotificacoes.filter(
            notificacao => notificacao.lida
        ).length;

        const porLerNaLista = total - lidas;

        document.getElementById('total-notifications').textContent = total;

        document.getElementById('unread-notifications').textContent = porLerNaLista;

        document.getElementById('read-notifications').textContent = lidas;

        const contadorMenu = document.getElementById(
            'notification-count'
        );

        const contadorSino = document.getElementById(
            'header-notification-count'
        );

        [contadorMenu, contadorSino].forEach(contador => {

            if (!contador) return;

            contador.textContent = porLer > 99
                ? '99+'
                : porLer;

            contador.hidden = porLer === 0;

        });

        document.getElementById('mark-all-read').disabled = porLer === 0;

    } catch (erro) {

        console.error('Erro ao atualizar contadores:', erro);
    }
}


// =====================================
// 10. CARREGAR NOTIFICAÇÕES
// =====================================

async function carregarNotificacoes() {

    esconderMensagem();

    listaNotificacoes.innerHTML = `
        <div class="notifications-loading">
            A carregar notificações...
        </div>
    `;

    try {

        todasNotificacoes = await pedidoApi(
            'GET',
            '/notificacoes?limite=200'
        );

        atualizarLista();

        await atualizarContadores();

    } catch (erro) {

        console.error('Erro ao carregar notificações:', erro);

        listaNotificacoes.replaceChildren();

        const elemento = document.createElement('p');

        elemento.className = 'empty-notifications';
        elemento.textContent = erro.message;

        listaNotificacoes.appendChild(elemento);
    }
}


// =====================================
// 11. ATUALIZAR LISTA
// =====================================

function atualizarLista() {

    listaNotificacoes.replaceChildren();

    const filtro = document.getElementById(
        'notification-filter'
    ).value;

    let notificacoes = [...todasNotificacoes];

    if (filtro === 'por_ler') {
        notificacoes = notificacoes.filter(n => !n.lida);
    }

    if (filtro === 'lidas') {
        notificacoes = notificacoes.filter(n => n.lida);
    }

    if (notificacoes.length === 0) {

        const vazio = document.createElement('div');

        vazio.className = 'empty-notifications';

        const icone = document.createElement('i');

        icone.setAttribute('data-lucide', 'bell-off');

        const texto = document.createElement('p');

        texto.textContent =
            filtro === 'por_ler'
                ? 'Não existem notificações por ler.'
                : filtro === 'lidas'
                    ? 'Ainda não existem notificações lidas.'
                    : 'Ainda não existem notificações.';

        vazio.append(icone, texto);

        listaNotificacoes.appendChild(vazio);

        atualizarRodape(notificacoes.length);

        if (window.lucide) lucide.createIcons();

        return;
    }

    notificacoes.forEach(notificacao => {

        const elemento = criarNotificacao(notificacao);

        listaNotificacoes.appendChild(elemento);
    });

    atualizarRodape(notificacoes.length);

    if (window.lucide) lucide.createIcons();
}


// =====================================
// 12. CRIAR CARTÃO DE NOTIFICAÇÃO
// =====================================

function criarNotificacao(notificacao) {

    const cartao = document.createElement('article');

    cartao.className = 'notification-item';

    if (!notificacao.lida) {
        cartao.classList.add('unread');
    }


    // Ícone

    const icone = document.createElement('div');

    icone.className = 'notification-icon';

    const desenho = document.createElement('i');

    desenho.setAttribute(
        'data-lucide',
        obterIcone(notificacao.tipo)
    );

    icone.appendChild(desenho);


    // Conteúdo

    const conteudo = document.createElement('div');

    conteudo.className = 'notification-content';

    const titulo = document.createElement('strong');

    titulo.textContent = obterTitulo(notificacao.tipo);

    const texto = document.createElement('p');

    texto.textContent = notificacao.mensagem;

    const data = document.createElement('span');

    data.className = 'notification-date';

    data.textContent = formatarDataHora(notificacao.data_criacao);

    conteudo.append(titulo, texto, data);


    // Ações

    const acoes = document.createElement('div');

    acoes.className = 'notification-actions';

    if (!notificacao.lida) {

        const botaoLer = document.createElement('button');

        botaoLer.type = 'button';

        botaoLer.textContent = 'Marcar como lida';

        botaoLer.addEventListener('click', () => {

            marcarComoLida(notificacao.id_notificacao);
        });

        acoes.appendChild(botaoLer);

    } else {

        const etiqueta = document.createElement('span');

        etiqueta.className = 'notification-read-label';

        etiqueta.textContent = 'Lida';

        acoes.appendChild(etiqueta);
    }


    // Abrir mensagem associada

    if (
        notificacao.tipo === 'mensagem_respondida' &&
        notificacao.id_mensagem
    ) {

        const link = document.createElement('a');

        link.href =
            `mensagens.html?id=${encodeURIComponent(notificacao.id_mensagem)}`;

        link.textContent = 'Ver mensagem';

        link.addEventListener('click', async (evento) => {

            evento.preventDefault();

            const destino = link.href;

            if (!notificacao.lida) {

                const sucesso = await marcarComoLida(
                    notificacao.id_notificacao
                );

                if (!sucesso) return;
            }

            window.location.href = destino;
        });

        acoes.appendChild(link);
    }


    // Abrir trabalho associado

    else if (notificacao.id_trabalho) {

        const link = document.createElement('a');

        link.href =
            `detalhes-trabalho.html?id=${encodeURIComponent(notificacao.id_trabalho)}`;

        link.textContent = 'Ver trabalho';

        acoes.appendChild(link);
    }


    cartao.append(icone, conteudo, acoes);

    return cartao;
}


// =====================================
// 13. ATUALIZAR RODAPÉ
// =====================================

function atualizarRodape(total) {

    document.getElementById('notifications-count').textContent =
        `${total} ${total === 1 ? 'notificação apresentada' : 'notificações apresentadas'}`;
}


// =====================================
// 14. MARCAR UMA NOTIFICAÇÃO COMO LIDA
// =====================================

async function marcarComoLida(id) {

    try {

        await pedidoApi(
            'PATCH',
            `/notificacoes/${id}/lida`
        );

        const notificacao = todasNotificacoes.find(
            n => String(n.id_notificacao) === String(id)
        );

        if (notificacao) {

            notificacao.lida = true;
        }

        atualizarLista();

        await atualizarContadores();

        return true;

    } catch (erro) {

        mostrarMensagem(erro.message, 'erro');

        return false;
    }
}


// =====================================
// 15. MARCAR TODAS COMO LIDAS
// =====================================

document.getElementById('mark-all-read')
    .addEventListener('click', async () => {

        const botao = document.getElementById('mark-all-read');

        botao.disabled = true;

        try {

            const resposta = await pedidoApi(
                'PATCH',
                '/notificacoes/lidas'
            );

            todasNotificacoes.forEach(notificacao => {

                notificacao.lida = true;
            });

            atualizarLista();

            await atualizarContadores();

            mostrarMensagem(
                resposta.mensagem || 'Todas as notificações foram marcadas como lidas.',
                'sucesso'
            );

        } catch (erro) {

            mostrarMensagem(erro.message, 'erro');

            botao.disabled = false;
        }
    });


// =====================================
// 16. FILTRAR NOTIFICAÇÕES
// =====================================

document.getElementById('notification-filter')
    .addEventListener('change', atualizarLista);


// =====================================
// 17. BOTÃO DE NOTIFICAÇÕES DO CABEÇALHO
// =====================================

document.querySelector('.notification-button')
    .addEventListener('click', () => {

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });


// =====================================
// 18. INICIALIZAR
// =====================================

verificarSessao();