// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';

const token = localStorage.getItem('token');

const parametros = new URLSearchParams(window.location.search);

const idTrabalho = parametros.get('id');

const mensagemDetalhes = document.getElementById('details-message');

const detalhesTrabalho = document.getElementById('work-details');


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

async function obterDados(rota) {

    const resposta = await fetch(`${API_URL}${rota}`, {

        headers: {
            'Authorization': `Bearer ${token}`
        }

    });

    if (resposta.status === 401) {

        terminarSessao();

        throw new Error('Sessão expirada.');

    }

    if (resposta.status === 404) {

        throw new Error('Trabalho não encontrado.');

    }

    if (resposta.status === 403) {

        throw new Error('Não tem autorização para consultar esta informação.');

    }

    if (!resposta.ok) {

        throw new Error('Não foi possível carregar a informação.');

    }

    return await resposta.json();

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

        const dados = await obterDados('/auth/me');

        const utilizador = dados.utilizador || dados;

        if (utilizador.perfil !== 'cliente') {

            terminarSessao();

            return;

        }

        apresentarCliente(utilizador);

        if (!idTrabalho || !/^[1-9]\d*$/.test(idTrabalho)) {

            throw new Error('Não foi indicado um trabalho válido.');

        }

        await carregarTrabalho();

    } catch (erro) {

        console.error(erro);

        mensagemDetalhes.hidden = false;
        mensagemDetalhes.className = 'erro';
        mensagemDetalhes.textContent = erro.message;

    }

}


// =====================================
// 5. APRESENTAR CLIENTE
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
// 6. ESTADOS DO TRABALHO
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
// 7. FORMATAR INFORMAÇÕES
// =====================================

function preencherCampo(id, valor) {

    document.getElementById(id).textContent =
        valor === null || valor === undefined || valor === ''
            ? 'Não indicado'
            : valor;

}


function formatarData(valor) {

    if (!valor) {

        return 'Por definir';

    }

    const data = new Date(valor);

    if (isNaN(data.getTime())) {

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
// 8. CARREGAR TRABALHO
// =====================================

async function carregarTrabalho() {

    const trabalho = await obterDados(
        `/trabalhos/${idTrabalho}`
    );

    apresentarTrabalho(trabalho);

    apresentarMateriais(trabalho.materiais || []);

    apresentarOdontograma(trabalho.dentes || []);

    mensagemDetalhes.hidden = true;

    detalhesTrabalho.hidden = false;
    
    inputFotografias.disabled = false;

    inputFicheiros.disabled = false;

    await Promise.allSettled([

        carregarFotografias(),
        carregarFicheiros(),
        carregarNotas()

    ]);

    if (window.lucide) {

        lucide.createIcons();

    }

}


// =====================================
// 9. APRESENTAR DADOS DO TRABALHO
// =====================================

function apresentarTrabalho(trabalho) {

    const referencia = '#' +
        String(trabalho.id_trabalho).padStart(4, '0');

    preencherCampo(
        'work-reference',
        `Trabalho ${referencia}`
    );

    preencherCampo('work-type', trabalho.tipo_trabalho);

    preencherCampo('detail-work-type', trabalho.tipo_trabalho);


    // Estado

    const estado = document.getElementById('work-status');

    estado.textContent =
        nomesEstados[trabalho.estado_trabalho] || 'Desconhecido';

    estado.className = 'status-badge';

    if (Object.hasOwn(nomesEstados, trabalho.estado_trabalho)) {

        estado.classList.add(
            `status-${trabalho.estado_trabalho}`
        );

    }


    // Datas

    preencherCampo(
        'creation-date',
        formatarData(trabalho.data_criacao)
    );

    preencherCampo(
        'acceptance-date',
        formatarData(trabalho.data_aceitacao)
    );

    preencherCampo(
        'deadline-date',
        formatarData(trabalho.data_limite)
    );


    // Destacar prazo próximo

    const cartaoPrazo = document.getElementById('deadline-card');

    cartaoPrazo.classList.remove('deadline-near');

    if (
        trabalho.data_limite &&
        trabalho.estado_trabalho !== 'finalizado'
    ) {

        const hoje = new Date();

        const limite = new Date(trabalho.data_limite);

        const hojeUTC = Date.UTC(
            hoje.getFullYear(),
            hoje.getMonth(),
            hoje.getDate()
        );

        const limiteUTC = Date.UTC(
            limite.getUTCFullYear(),
            limite.getUTCMonth(),
            limite.getUTCDate()
        );

        const diasRestantes =
            (limiteUTC - hojeUTC) / 86400000;

        if (diasRestantes <= 3) {

            cartaoPrazo.classList.add('deadline-near');

        }

    }


    // Paciente

    preencherCampo('patient-name', trabalho.paciente);

    preencherCampo('doctor-name', trabalho.medico);

    preencherCampo('patient-sex', trabalho.paciente_sexo);

    preencherCampo(

        'patient-age',

        trabalho.paciente_idade != null
            ? `${trabalho.paciente_idade} anos`
            : null

    );


    // Características do trabalho

    const naturezas = {

        fisico: 'Físico',
        digital: 'Digital'

    };

    preencherCampo(
        'work-nature',
        naturezas[trabalho.natureza]
    );

    preencherCampo('work-color', trabalho.cor);

    preencherCampo(
        'appointment-date',
        formatarData(trabalho.data_proxima_consulta)
    );

    preencherCampo(
        'initial-notes',
        trabalho.notas_iniciais
    );


    // Material físico

    const secaoMaterial = document.getElementById(
        'physical-material-section'
    );

    secaoMaterial.hidden = trabalho.natureza !== 'fisico';

    preencherCampo(
        'physical-material',
        trabalho.material_a_enviar
    );

}


// =====================================
// 10. APRESENTAR MATERIAIS
// =====================================

function apresentarMateriais(materiais) {

    const lista = document.getElementById('work-materials');

    lista.replaceChildren();

    if (materiais.length === 0) {

        lista.textContent = 'Sem materiais associados.';

        return;

    }

    materiais.forEach(material => {

        const elemento = document.createElement('span');

        elemento.className = 'material-tag';

        elemento.textContent = material.nome;

        lista.appendChild(elemento);

    });

}


// =====================================
// 11. APRESENTAR ODONTOGRAMA
// =====================================

function apresentarOdontograma(dentes) {

    const dentesSelecionados = dentes.map(
        dente => Number(dente.numero_dente)
    );

    Odontograma.renderizar(

        document.getElementById('odontograma'),

        {

            modo: 'consulta',

            dentesSelecionados: dentesSelecionados

        }

    );

    document.getElementById('selected-teeth-list').textContent =

        dentesSelecionados.length > 0
            ? dentesSelecionados.join(', ')
            : 'Nenhum';

}


// =====================================
// 12. MENSAGENS DE LISTAS VAZIAS
// =====================================

function apresentarMensagemLista(lista, mensagem) {

    lista.replaceChildren();

    const elemento = document.createElement('p');

    elemento.className = 'empty-content';

    elemento.textContent = mensagem;

    lista.appendChild(elemento);

}


// =====================================
// 13. CARREGAR FOTOGRAFIAS
// =====================================

async function carregarFotografias() {

    const lista = document.getElementById('photos-list');

    try {

        const fotografias = await obterDados(
            `/trabalhos/${idTrabalho}/fotografias`
        );

        lista.replaceChildren();

        if (fotografias.length === 0) {

            apresentarMensagemLista(
                lista,
                'Não existem fotografias associadas.'
            );

            return;

        }

        fotografias.forEach((fotografia, indice) => {

            const cartao = document.createElement('div');

            cartao.className = 'photo-card';

            const informacao = document.createElement('div');

            informacao.className = 'photo-information';

            const titulo = document.createElement('strong');

            titulo.textContent = fotografia.descricao ||
                `Fotografia ${indice + 1}`;

            const data = document.createElement('p');

            data.textContent = formatarData(
                fotografia.data_upload
            );

            informacao.append(titulo, data);

            cartao.appendChild(informacao);

            lista.appendChild(cartao);

        });

    } catch (erro) {

        apresentarMensagemLista(
            lista,
            'Não foi possível carregar as fotografias.'
        );

    }

}


// =====================================
// 14. CARREGAR FICHEIROS
// =====================================

async function carregarFicheiros() {

    const lista = document.getElementById('files-list');

    try {

        const ficheiros = await obterDados(
            `/trabalhos/${idTrabalho}/ficheiros`
        );

        lista.replaceChildren();

        if (ficheiros.length === 0) {

            apresentarMensagemLista(
                lista,
                'Não existem ficheiros associados.'
            );

            return;

        }

        ficheiros.forEach(ficheiro => {

            const cartao = document.createElement('div');

            cartao.className = 'file-card';

            const icone = document.createElement('div');

            icone.className = 'file-icon';

            icone.innerHTML = '<i data-lucide="file"></i>';

            const informacao = document.createElement('div');

            informacao.className = 'file-information';

            const nome = document.createElement('strong');

            nome.textContent = ficheiro.nome_ficheiro;

            const data = document.createElement('p');

            data.textContent = formatarData(
                ficheiro.data_upload
            );

            informacao.append(nome, data);

            cartao.append(icone, informacao);

            lista.appendChild(cartao);

        });

    } catch (erro) {

        apresentarMensagemLista(
            lista,
            'Não foi possível carregar os ficheiros.'
        );

    }

}


// =====================================
// 15. CARREGAR NOTAS DO LABORATÓRIO
// =====================================

async function carregarNotas() {

    const lista = document.getElementById('notes-list');

    try {

        const dados = await obterDados(
            `/trabalhos/${idTrabalho}/notas`
        );

        const notas = dados.filter(
            nota => nota.visibilidade === 'cliente'
        );

        lista.replaceChildren();

        if (notas.length === 0) {

            apresentarMensagemLista(
                lista,
                'Ainda não existem notas do laboratório.'
            );

            return;

        }

        notas.forEach(nota => {

            const cartao = document.createElement('div');

            cartao.className = 'note-card';

            const cabecalho = document.createElement('div');

            cabecalho.className = 'note-header';

            const autor = document.createElement('strong');

            autor.textContent = nota.autor || 'Laboratório';

            const data = document.createElement('span');

            data.textContent = formatarData(
                nota.data_criacao
            );

            const conteudo = document.createElement('p');

            conteudo.textContent = nota.conteudo;

            cabecalho.append(autor, data);

            cartao.append(cabecalho, conteudo);

            lista.appendChild(cartao);

        });

    } catch (erro) {

        apresentarMensagemLista(
            lista,
            'Não foi possível carregar as notas.'
        );

    }

}

// =====================================
// ADICIONAR FOTOGRAFIAS E FICHEIROS
// =====================================

const inputFotografias = document.getElementById('add-photos');

const inputFicheiros = document.getElementById('add-files');

let envioEmCurso = false;


async function enviarAnexos(input, tipo, idMensagem) {

    if (envioEmCurso || input.files.length === 0) {

        return;

    }

    const mensagem = document.getElementById(idMensagem);

    const ficheiros = Array.from(input.files);

    const erros = [];

    let enviados = 0;

    envioEmCurso = true;

    inputFotografias.disabled = true;
    inputFicheiros.disabled = true;

    mensagem.hidden = false;
    mensagem.className = '';
    mensagem.textContent = 'A enviar ficheiros...';

    try {

        for (const ficheiro of ficheiros) {

            try {

                if (ficheiro.size > 10 * 1024 * 1024) {

                    throw new Error('O ficheiro ultrapassa os 10 MB.');

                }

                const formulario = new FormData();

                formulario.append('ficheiro', ficheiro);

                const resposta = await fetch(

                    `${API_URL}/trabalhos/${idTrabalho}/${tipo}`,

                    {

                        method: 'POST',

                        headers: {

                            'Authorization': `Bearer ${token}`

                        },

                        body: formulario

                    }

                );

                if (resposta.status === 401) {

                    terminarSessao();

                    return;

                }

                const dados = await resposta.json().catch(() => ({}));

                if (!resposta.ok) {

                    throw new Error(
                        dados.erro || 'Não foi possível enviar o ficheiro.'
                    );

                }

                enviados++;

            } catch (erro) {

                erros.push(`${ficheiro.name}: ${erro.message}`);

            }

        }

        if (erros.length > 0) {

            mensagem.className = 'erro';

            mensagem.textContent =
                `${enviados} ficheiro(s) enviado(s). ` +
                erros.join(' | ');

        } else {

            mensagem.className = 'sucesso';

            mensagem.textContent =
                'Ficheiros enviados com sucesso!';

        }

        if (tipo === 'fotografias') {

            await carregarFotografias();

        } else {

            await carregarFicheiros();

        }

        if (window.lucide) {

            lucide.createIcons();

        }

    } finally {

        input.value = '';

        envioEmCurso = false;

        inputFotografias.disabled = false;
        inputFicheiros.disabled = false;

    }

}


// ADICIONAR FOTOGRAFIAS

inputFotografias.addEventListener('change', () => {

    enviarAnexos(

        inputFotografias,

        'fotografias',

        'photos-message'

    );

});


// ADICIONAR FICHEIROS

inputFicheiros.addEventListener('change', () => {

    enviarAnexos(

        inputFicheiros,

        'ficheiros',

        'files-message'

    );

});

// =====================================
// 16. INICIALIZAR PÁGINA
// =====================================

verificarSessao();