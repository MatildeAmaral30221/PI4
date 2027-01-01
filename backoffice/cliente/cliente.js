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

        apresentarCliente(utilizador);
        await carregarTrabalhos();

    } catch (erro) {

        console.error('Erro de autenticação:', erro);

        alert('Não foi possível verificar a sessão. Confirme que a API está a funcionar.');

        window.location.replace('../../index.html');

    }

}


// =====================================
// 4. APRESENTAR DADOS DO CLIENTE
// =====================================

function apresentarCliente(utilizador) {

    const nome = utilizador.nome || 'Cliente';

    document.getElementById('client-name').textContent = nome;

    document.getElementById('welcome-name').textContent =
        `Olá, ${nome}`;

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
        ['disponivel', 'encaminhado', 'em_execucao']
            .includes(trabalho.estado_trabalho)
    ).length;

    const pendentes = trabalhos.filter(trabalho =>
        ['pendente', 'standby']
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
// 11. INICIALIZAR DASHBOARD
// =====================================


verificarSessao();