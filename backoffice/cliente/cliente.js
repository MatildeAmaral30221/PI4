// =====================================
// 1. CONFIGURAÇÕES DA API
// =====================================

const API_URL = 'http://localhost:3000';

const token = localStorage.getItem('token');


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
// 3. VERIFICAR AUTENTICAÇÃO
// =====================================

async function verificarSessao() {

    if (!token) {
        terminarSessao();
        return;
    }

    try {

        const resposta = await fetch(`${API_URL}/auth/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (resposta.status === 401 || resposta.status === 403) {
            terminarSessao();
            return;
        }

        if (!resposta.ok) {
            throw new Error('Não foi possível verificar a sessão.');
        }

        const dados = await resposta.json();

        const utilizador = dados.utilizador || dados;

        if (utilizador.perfil !== 'cliente') {
            terminarSessao();
            return;
        }

        const respostaCliente = await fetch(`${API_URL}/clientes/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!respostaCliente.ok) {
            throw new Error('Não foi possível carregar os dados do cliente.');
        }

        const cliente = await respostaCliente.json();

        apresentarCliente(cliente);

        await carregarTrabalhos();
        await carregarAtividade();

    } catch (erro) {

        console.error('Erro de autenticação:', erro);

        alert('Não foi possível verificar a sessão. Confirme que a API está a funcionar.');

        window.location.replace('../../index.html');

    }

}


// =====================================
// 4. APRESENTAR DADOS DO CLIENTE
// =====================================

function apresentarCliente(cliente) {

    const nome = cliente.nome_entidade || 'Cliente';

    document.getElementById('client-name').textContent = nome;

    const iniciais = nome
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(palavra => palavra.charAt(0))
        .join('')
        .toUpperCase();

    document.getElementById('user-avatar').textContent =
        iniciais;

}

// =====================================
// 5. CARREGAR TRABALHOS DO CLIENTE
// =====================================

async function carregarTrabalhos() {

    try {

        const resposta = await fetch(`${API_URL}/trabalhos`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!resposta.ok) {
            throw new Error('Não foi possível carregar os trabalhos.');
        }

        const trabalhos = await resposta.json();

        atualizarEstatisticas(trabalhos);
        apresentarTrabalhosRecentes(trabalhos);

    } catch (erro) {

        console.error('Erro ao carregar trabalhos:', erro);

        document.querySelectorAll(
            '#total-trabalhos, #em-producao, #pendentes, #concluidos'
        ).forEach(elemento => {
            elemento.textContent = '—';
        });

        mostrarEstadoTabela('Não foi possível carregar os trabalhos.');

    }

}


// =====================================
// 6. ATUALIZAR CARTÕES DE ESTATÍSTICAS
// =====================================


function atualizarEstatisticas(trabalhos) {

    const emProducao = trabalhos.filter(trabalho =>
        trabalho.estado_trabalho === 'em_execucao'
    ).length;

    const pendentes = trabalhos.filter(trabalho =>
        ['pendente', 'disponivel', 'encaminhado', 'standby']
            .includes(trabalho.estado_trabalho)
    ).length;

    const concluidos = trabalhos.filter(trabalho =>
        trabalho.estado_trabalho === 'finalizado'
    ).length;

    document.getElementById('total-trabalhos').textContent =
        trabalhos.length;

    document.getElementById('em-producao').textContent =
        emProducao;

    document.getElementById('pendentes').textContent =
        pendentes;

    document.getElementById('concluidos').textContent =
        concluidos;
}


// =====================================
// 7. NOMES DOS ESTADOS
// =====================================

const nomesEstados = {
    pendente: 'A aguardar aceitação',
    disponivel: 'Aceite',
    encaminhado: 'Encaminhado',
    em_execucao: 'Em produção',
    standby: 'Em espera',
    finalizado: 'Concluído'
};


// =====================================
// 8. FORMATAR DATAS
// =====================================

function formatarData(data) {

    if (!data) return 'Por definir';

    return new Date(data).toLocaleDateString('pt-PT', {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC'
    });

}


// =====================================
// 9. MENSAGEM DA TABELA
// =====================================

function mostrarEstadoTabela(mensagem) {

    const tabela = document.getElementById('recent-works');

    tabela.replaceChildren();

    const linha = tabela.insertRow();
    const celula = linha.insertCell();

    celula.colSpan = 5;
    celula.className = 'empty-state';
    celula.textContent = mensagem;

}


// =====================================
// 10. APRESENTAR TRABALHOS RECENTES
// =====================================

function apresentarTrabalhosRecentes(trabalhos) {

    const tabela = document.getElementById('recent-works');

    tabela.replaceChildren();

    if (trabalhos.length === 0) {

        mostrarEstadoTabela('Ainda não existem trabalhos.');
        return;

    }

    const recentes = [...trabalhos]
        .sort((a, b) =>
            new Date(b.data_criacao) - new Date(a.data_criacao)
        )
        .slice(0, 5);

    recentes.forEach(trabalho => {

        const linha = tabela.insertRow();

        const valores = [
            `#${trabalho.id_trabalho}`,
            trabalho.paciente || '—',
            trabalho.tipo_trabalho || '—',
            formatarData(trabalho.data_limite)
        ];

        valores.forEach(valor => {
            const celula = linha.insertCell();
            celula.textContent = valor;
        });

        const celulaEstado = linha.insertCell();
        const estado = document.createElement('span');

        estado.className = 'estado-trabalho';

        if (Object.hasOwn(nomesEstados, trabalho.estado_trabalho)) {
            estado.classList.add(trabalho.estado_trabalho);
        }

        estado.textContent =
            nomesEstados[trabalho.estado_trabalho] ||
            'Desconhecido';

        celulaEstado.appendChild(estado);

    });

}

// =====================================
// 11. CARREGAR ATIVIDADE RECENTE
// =====================================

async function carregarAtividade() {

    const lista = document.getElementById('activity-list');

    try {

        const resposta = await fetch(
            `${API_URL}/notificacoes?limite=5`,
            {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        if (!resposta.ok) {
            throw new Error('Não foi possível carregar a atividade.');
        }

        const notificacoes = await resposta.json();

        lista.replaceChildren();

        if (!notificacoes.length) {

            const vazio = document.createElement('p');

            vazio.className = 'empty-state';
            vazio.textContent = 'Ainda não existem atualizações.';

            lista.appendChild(vazio);

            return;
        }

        const tipos = {

            mensagem_respondida: {
                titulo: 'Mensagem respondida',
                icone: 'message-circle'
            },

            trabalho_aceite: {
                titulo: 'Trabalho aceite',
                icone: 'check-circle'
            },

            trabalho_finalizado: {
                titulo: 'Trabalho concluído',
                icone: 'package-check'
            },

            trabalho_standby: {
                titulo: 'Trabalho em espera',
                icone: 'pause-circle'
            },

            trabalho_encaminhado: {
                titulo: 'Trabalho encaminhado',
                icone: 'arrow-right-circle'
            },

            data_limite_alterada: {
                titulo: 'Data limite alterada',
                icone: 'calendar-clock'
            },

            nota_cliente: {
                titulo: 'Nova nota do laboratório',
                icone: 'file-text'
            }

        };

        notificacoes.forEach(notificacao => {

            const tipo = tipos[notificacao.tipo] || {
                titulo: 'Nova atualização',
                icone: 'bell'
            };

            const item = document.createElement('a');

            item.className = 'dashboard-activity-item';

            item.href = 'notificacoes.html';

            const caixaIcone = document.createElement('div');

            caixaIcone.className = 'dashboard-activity-icon';

            const icone = document.createElement('i');

            icone.setAttribute('data-lucide', tipo.icone);

            caixaIcone.appendChild(icone);

            const conteudo = document.createElement('div');

            conteudo.className = 'dashboard-activity-content';

            const titulo = document.createElement('strong');

            titulo.textContent = tipo.titulo;

            const mensagem = document.createElement('p');

            mensagem.textContent = notificacao.mensagem;

            const data = document.createElement('small');

            data.textContent = new Date(
                notificacao.data_criacao
            ).toLocaleString('pt-PT', {
                day: '2-digit',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit'
            });

            conteudo.append(titulo, mensagem, data);

            item.append(caixaIcone, conteudo);

            lista.appendChild(item);

        });

        if (window.lucide) lucide.createIcons();

    } catch (erro) {

        console.error('Erro ao carregar atividade:', erro);

        lista.replaceChildren();

        const elemento = document.createElement('p');

        elemento.className = 'empty-state';

        elemento.textContent =
            'Não foi possível carregar as atualizações.';

        lista.appendChild(elemento);
    }
}


// =====================================
// 12. INICIALIZAR DASHBOARD
// =====================================

verificarSessao();