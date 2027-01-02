// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';

const token = localStorage.getItem('token');

let todosTrabalhos = [];

let trabalhosCarregados = false;

const listaTrabalhos = document.getElementById('works-list');

const contadorTrabalhos = document.getElementById('works-count');

const pesquisa = document.getElementById('search-work');

const filtroEstado = document.getElementById('filter-status');

const filtroNatureza = document.getElementById('filter-nature');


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
// 3. VERIFICAR SESSÃO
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
// 4. APRESENTAR CLIENTE
// =====================================

function apresentarCliente(utilizador) {

    const nome = utilizador.nome || 'Cliente';

    document.getElementById('client-name').textContent = nome;

    const iniciais = nome
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(palavra => palavra.charAt(0))
        .join('')
        .toUpperCase();

    document.getElementById('user-avatar').textContent = iniciais;

}


// =====================================
// 5. NOMES DOS ESTADOS
// =====================================

const nomesEstados = {

    pendente: 'A aguardar aceitação',

    disponivel: 'Aceite',

    encaminhado: 'Encaminhado',

    em_execucao: 'Em produção',

    standby: 'Em espera',

    finalizado: 'Concluído'

};

const nomesNaturezas = {

    fisico: 'Físico',

    digital: 'Digital'

};


// =====================================
// 6. CARREGAR TRABALHOS DA API
// =====================================

async function carregarTrabalhos() {

    try {

        const resposta = await fetch(`${API_URL}/trabalhos`, {

            headers: {
                'Authorization': `Bearer ${token}`
            }

        });

        if (resposta.status === 401) {

            terminarSessao();

            return;

        }

        if (!resposta.ok) {

            throw new Error('Não foi possível carregar os trabalhos.');

        }

        todosTrabalhos = await resposta.json();

        if (!Array.isArray(todosTrabalhos)) {

            throw new Error('Resposta inválida da API.');

        }

        trabalhosCarregados = true;

        filtrarTrabalhos();

    } catch (erro) {

        console.error('Erro ao carregar trabalhos:', erro);

        trabalhosCarregados = false;

        apresentarMensagemTabela(
            'Não foi possível carregar os trabalhos.'
        );

        contadorTrabalhos.textContent = 'Erro ao carregar trabalhos.';

    }

}


// =====================================
// 7. FORMATAR DATAS
// =====================================

function formatarData(valor) {

    if (!valor) {

        return 'Por definir';

    }

    const data = new Date(valor);

    if (Number.isNaN(data.getTime())) {

        return 'Por definir';

    }

    return data.toLocaleDateString('pt-PT', {

        day: '2-digit',

        month: '2-digit',

        year: 'numeric',

        timeZone: 'UTC'

    });

}


// =====================================
// 8. MENSAGEM DE TABELA VAZIA
// =====================================

function apresentarMensagemTabela(texto) {

    listaTrabalhos.replaceChildren();

    const linha = document.createElement('tr');

    const coluna = document.createElement('td');

    coluna.colSpan = 7;

    coluna.className = 'empty-table';

    coluna.textContent = texto;

    linha.appendChild(coluna);

    listaTrabalhos.appendChild(linha);

}


// =====================================
// 9. CRIAR COLUNA DA TABELA
// =====================================

function criarColuna(texto, classe = '') {

    const coluna = document.createElement('td');

    coluna.textContent = texto;

    if (classe) {

        coluna.className = classe;

    }

    return coluna;

}


// =====================================
// 10. APRESENTAR TRABALHOS
// =====================================

function apresentarTrabalhos(trabalhos) {

    listaTrabalhos.replaceChildren();

    if (trabalhos.length === 0) {

        apresentarMensagemTabela(

            todosTrabalhos.length === 0

                ? 'Ainda não existem trabalhos registados.'

                : 'Não foram encontrados trabalhos com estes filtros.'

        );

        contadorTrabalhos.textContent = '0 trabalhos';

        return;

    }

    trabalhos.forEach(trabalho => {

        const linha = document.createElement('tr');


        // Referência

        const referencia = '#' + String(
            trabalho.id_trabalho
        ).padStart(4, '0');

        linha.appendChild(
            criarColuna(referencia, 'work-reference')
        );


        // Paciente

        linha.appendChild(
            criarColuna(
                trabalho.paciente || '—',
                'work-patient'
            )
        );


        // Tipo de trabalho

        linha.appendChild(
            criarColuna(trabalho.tipo_trabalho || '—')
        );


        // Natureza

        linha.appendChild(
            criarColuna(
                nomesNaturezas[trabalho.natureza] || '—'
            )
        );


        // Estado

        const colunaEstado = document.createElement('td');

        const estado = document.createElement('span');

        estado.className = 'status-badge';

        if (Object.hasOwn(nomesEstados, trabalho.estado_trabalho)) {

            estado.classList.add(
                `status-${trabalho.estado_trabalho}`
            );

        }

        estado.textContent =
            nomesEstados[trabalho.estado_trabalho] || 'Desconhecido';

        colunaEstado.appendChild(estado);

        linha.appendChild(colunaEstado);


        // Data limite

        const colunaPrazo = criarColuna(
            formatarData(trabalho.data_limite),
            'work-deadline'
        );

        if (!trabalho.data_limite) {

            colunaPrazo.classList.add('deadline-undefined');

        } else if (
            trabalho.prazo_proximo === true &&
            trabalho.estado_trabalho !== 'finalizado'
        ) {

            colunaPrazo.classList.add('deadline-near');

        }

        linha.appendChild(colunaPrazo);


        // Botão de detalhes

        const colunaAcoes = document.createElement('td');

        const botao = document.createElement('button');

        botao.type = 'button';

        botao.className = 'view-work-button';

        botao.innerHTML = `
            Ver detalhes
            <i data-lucide="chevron-right"></i>
        `;

        botao.addEventListener('click', () => {

        window.location.href =
            'detalhes-trabalho.html?id=' +
            encodeURIComponent(trabalho.id_trabalho);

    });

        colunaAcoes.appendChild(botao);

        linha.appendChild(colunaAcoes);

        listaTrabalhos.appendChild(linha);

    });


    // Contador de resultados

    contadorTrabalhos.textContent =
        `A apresentar ${trabalhos.length} de ${todosTrabalhos.length} trabalhos`;


    // Atualizar ícones

    if (window.lucide) {

        lucide.createIcons();

    }

}


// =====================================
// 11. NORMALIZAR PESQUISA
// =====================================

function normalizarTexto(texto) {

    return String(texto ?? '')

        .normalize('NFD')

        .replace(/[\u0300-\u036f]/g, '')

        .toLowerCase()

        .trim();

}


// =====================================
// 12. PESQUISA E FILTROS
// =====================================

function filtrarTrabalhos() {

    if (!trabalhosCarregados) {

        return;

    }

    const termo = normalizarTexto(pesquisa.value);

    const estado = filtroEstado.value;

    const natureza = filtroNatureza.value;

    const resultados = todosTrabalhos.filter(trabalho => {

        const textoPesquisa = normalizarTexto([

            trabalho.id_trabalho,

            '#' + String(trabalho.id_trabalho).padStart(4, '0'),

            trabalho.paciente,

            trabalho.tipo_trabalho,

            trabalho.medico,

            nomesEstados[trabalho.estado_trabalho],

            nomesNaturezas[trabalho.natureza]

        ].join(' '));

        const correspondePesquisa =
            textoPesquisa.includes(termo);

        const correspondeEstado =
            !estado || trabalho.estado_trabalho === estado;

        const correspondeNatureza =
            !natureza || trabalho.natureza === natureza;

        return correspondePesquisa &&
               correspondeEstado &&
               correspondeNatureza;

    });

    // Integração: ordenar por data limite (clicar em "Data limite")
    apresentarTrabalhos(ordenarPorPrazo(resultados));

}


// =====================================
// ORDENAR POR DATA LIMITE (integração)
// Enunciado: "A listagem deverá permitir ordenar os trabalhos por data limite."
// =====================================

let ordemPrazo = 'asc';

function ordenarPorPrazo(lista) {
    return [...lista].sort((a, b) => {
        if (!a.data_limite && !b.data_limite) return 0;
        if (!a.data_limite) return 1;
        if (!b.data_limite) return -1;
        const diferenca = new Date(a.data_limite) - new Date(b.data_limite);
        return ordemPrazo === 'asc' ? diferenca : -diferenca;
    });
}

document.getElementById('ordenar-prazo').addEventListener('click', () => {
    ordemPrazo = ordemPrazo === 'asc' ? 'desc' : 'asc';
    document.getElementById('ordenar-prazo').textContent =
        ordemPrazo === 'asc' ? 'Data limite ↑' : 'Data limite ↓';
    filtrarTrabalhos();
});


// =====================================
// 13. EVENTOS DOS FILTROS
// =====================================

pesquisa.addEventListener('input', filtrarTrabalhos);

filtroEstado.addEventListener('change', filtrarTrabalhos);

filtroNatureza.addEventListener('change', filtrarTrabalhos);


// =====================================
// 14. INICIALIZAR PÁGINA
// =====================================

verificarSessao();