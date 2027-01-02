
// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';
const token = localStorage.getItem('token');

const parametros = new URLSearchParams(window.location.search);
const idTrabalho = parametros.get('id');

const mensagemDetalhes = document.getElementById('details-message');
const detalhesTrabalho = document.getElementById('work-details');

const inputFotografias = document.getElementById('add-photos');
const inputFicheiros = document.getElementById('add-files');

let envioEmCurso = false;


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
            Authorization: `Bearer ${token}`
        }
    });

    const dados = await resposta.json().catch(() => ({}));

    if (resposta.status === 401) {
        terminarSessao();
        throw new Error('Sessão expirada.');
    }

    if (resposta.status === 403) {
        throw new Error('Não tem autorização para consultar esta informação.');
    }

    if (resposta.status === 404) {
        throw new Error('Trabalho não encontrado ou sem acesso.');
    }

    if (!resposta.ok) {
        throw new Error(dados.erro || 'Não foi possível carregar a informação.');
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

        console.error('Erro:', erro);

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
// 6. ESTADOS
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

    if (!valor) return 'Por definir';

    const data = new Date(valor);

    if (isNaN(data.getTime())) return 'Por definir';

    return data.toLocaleDateString('pt-PT', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC'
    });
}


// Só aceitar ligações HTTPS para os anexos.
function obterUrlSegura(valor) {

    try {

        const url = new URL(valor);

        if (url.protocol !== 'https:') return null;

        return url.href;

    } catch {

        return null;
    }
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
// 9. APRESENTAR TRABALHO
// =====================================

function apresentarTrabalho(trabalho) {

    const referencia = '#' +
        String(trabalho.id_trabalho).padStart(4, '0');

    preencherCampo('work-reference', `Trabalho ${referencia}`);

    preencherCampo('work-type', trabalho.tipo_trabalho);
    preencherCampo('detail-work-type', trabalho.tipo_trabalho);

    // Estado

    const estado = document.getElementById('work-status');

    estado.textContent =
        nomesEstados[trabalho.estado_trabalho] || 'Desconhecido';

    estado.className = 'status-badge';

    if (Object.hasOwn(nomesEstados, trabalho.estado_trabalho)) {
        estado.classList.add(`status-${trabalho.estado_trabalho}`);
    }

    // Datas

    preencherCampo('creation-date', formatarData(trabalho.data_criacao));
    preencherCampo('acceptance-date', formatarData(trabalho.data_aceitacao));
    preencherCampo('deadline-date', formatarData(trabalho.data_limite));

    // Prazo próximo

    const cartaoPrazo = document.getElementById('deadline-card');

    cartaoPrazo.classList.remove('deadline-near');

    if (trabalho.data_limite && trabalho.estado_trabalho !== 'finalizado') {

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

        const diasRestantes = (limiteUTC - hojeUTC) / 86400000;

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

    // Características

    const naturezas = {
        fisico: 'Físico',
        digital: 'Digital'
    };

    preencherCampo('work-nature', naturezas[trabalho.natureza]);

    preencherCampo('work-color', trabalho.cor);

    preencherCampo(
        'appointment-date',
        formatarData(trabalho.data_proxima_consulta)
    );

    preencherCampo('initial-notes', trabalho.notas_iniciais);

    // Material físico

    const secaoMaterial = document.getElementById(
        'physical-material-section'
    );

    secaoMaterial.hidden = trabalho.natureza !== 'fisico';

    preencherCampo('physical-material', trabalho.material_a_enviar);
}


// =====================================
// 10. MATERIAIS
// =====================================

function apresentarMateriais(materiais) {

    const lista = document.getElementById('work-materials');

    lista.replaceChildren();

    if (!materiais.length) {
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
// 11. ODONTOGRAMA
// =====================================

function apresentarOdontograma(dentes) {

    const dentesSelecionados = dentes.map(
        dente => Number(dente.numero_dente)
    );

    Odontograma.renderizar(
        document.getElementById('odontograma'),
        {
            modo: 'consulta',
            dentesSelecionados
        }
    );

    document.getElementById('selected-teeth-list').textContent =
        dentesSelecionados.length
            ? dentesSelecionados.join(', ')
            : 'Nenhum';
}


// =====================================
// 12. LISTAS VAZIAS
// =====================================

function apresentarMensagemLista(lista, mensagem) {

    lista.replaceChildren();

    const elemento = document.createElement('p');

    elemento.className = 'empty-content';
    elemento.textContent = mensagem;

    lista.appendChild(elemento);
}


// =====================================
// 13. VISUALIZADOR DE FOTOGRAFIAS
// =====================================

function criarVisualizadorFotografia(url, descricao) {

    let visualizador = document.getElementById('photo-viewer');

    if (!visualizador) {

        visualizador = document.createElement('div');

        visualizador.id = 'photo-viewer';

        visualizador.innerHTML = `
            <button type="button" class="photo-viewer-close"
                    aria-label="Fechar fotografia">&times;</button>
            <img class="photo-viewer-image" alt="">
            <p class="photo-viewer-caption"></p>
        `;

        Object.assign(visualizador.style, {
            position: 'fixed',
            inset: '0',
            background: 'rgba(0,0,0,0.88)',
            zIndex: '99999',
            display: 'none',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            padding: '30px'
        });

        const imagem = visualizador.querySelector('img');

        Object.assign(imagem.style, {
            maxWidth: '90%',
            maxHeight: '80vh',
            objectFit: 'contain',
            borderRadius: '8px'
        });

        const fechar = () => {
            visualizador.style.display = 'none';
        };

        visualizador.addEventListener('click', evento => {
            if (
                evento.target === visualizador ||
                evento.target.classList.contains('photo-viewer-close')
            ) {
                fechar();
            }
        });

        document.addEventListener('keydown', evento => {
            if (evento.key === 'Escape') fechar();
        });

        document.body.appendChild(visualizador);
    }

    visualizador.querySelector('img').src = url;
    visualizador.querySelector('img').alt = descricao;
    visualizador.querySelector('.photo-viewer-caption').textContent = descricao;

    visualizador.style.display = 'flex';
}


// =====================================
// 14. CARREGAR FOTOGRAFIAS
// =====================================

async function carregarFotografias() {

    const lista = document.getElementById('photos-list');

    try {

        const fotografias = await obterDados(
            `/trabalhos/${idTrabalho}/fotografias`
        );

        lista.replaceChildren();

        if (!fotografias.length) {

            apresentarMensagemLista(
                lista,
                'Não existem fotografias associadas.'
            );

            return;
        }

        fotografias.forEach((fotografia, indice) => {

            const url = obterUrlSegura(fotografia.caminho_ficheiro);

            const cartao = document.createElement('div');

            cartao.className = 'photo-card';

            if (url) {

                const imagem = document.createElement('img');

                imagem.src = url;
                imagem.alt = fotografia.descricao || `Fotografia ${indice + 1}`;
                imagem.loading = 'lazy';

                Object.assign(imagem.style, {
                    width: '100%',
                    maxHeight: '220px',
                    objectFit: 'cover',
                    borderRadius: '8px',
                    cursor: 'zoom-in'
                });

                imagem.addEventListener('click', () => {
                    criarVisualizadorFotografia(
                        url,
                        fotografia.descricao || `Fotografia ${indice + 1}`
                    );
                });

                cartao.appendChild(imagem);

            } else {

                const aviso = document.createElement('p');

                aviso.textContent = 'Imagem indisponível.';
                cartao.appendChild(aviso);
            }

            const informacao = document.createElement('div');

            informacao.className = 'photo-information';

            const titulo = document.createElement('strong');

            titulo.textContent =
                fotografia.descricao || `Fotografia ${indice + 1}`;

            const data = document.createElement('p');

            data.textContent = formatarData(fotografia.data_upload);

            informacao.append(titulo, data);

            cartao.appendChild(informacao);

            lista.appendChild(cartao);
        });

    } catch (erro) {

        console.error('Erro nas fotografias:', erro);

        apresentarMensagemLista(
            lista,
            'Não foi possível carregar as fotografias.'
        );
    }
}


// =====================================
// 15. CARREGAR FICHEIROS
// =====================================

async function carregarFicheiros() {

    const lista = document.getElementById('files-list');

    try {

        const ficheiros = await obterDados(
            `/trabalhos/${idTrabalho}/ficheiros`
        );

        lista.replaceChildren();

        if (!ficheiros.length) {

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

            data.textContent = formatarData(ficheiro.data_upload);

            informacao.append(nome, data);

            cartao.append(icone, informacao);

            const url = obterUrlSegura(ficheiro.caminho_ficheiro);

            if (url) {

                const link = document.createElement('a');

                link.href = url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = 'Abrir ficheiro';
                link.className = 'file-open-link';

                cartao.appendChild(link);

            } else {

                const aviso = document.createElement('p');

                aviso.textContent = 'Ficheiro indisponível.';

                cartao.appendChild(aviso);
            }

            lista.appendChild(cartao);
        });

        if (window.lucide) lucide.createIcons();

    } catch (erro) {

        console.error('Erro nos ficheiros:', erro);

        apresentarMensagemLista(
            lista,
            'Não foi possível carregar os ficheiros.'
        );
    }
}


// =====================================
// 16. CARREGAR NOTAS DO LABORATÓRIO
// =====================================

async function carregarNotas() {

    const lista = document.getElementById('notes-list');

    try {

        const notas = await obterDados(
            `/trabalhos/${idTrabalho}/notas`
        );

        lista.replaceChildren();

        // A API já filtra as notas internas.
        // Mantemos uma segunda verificação no frontend.

        const notasVisiveis = notas.filter(
            nota => nota.visibilidade === 'cliente'
        );

        if (!notasVisiveis.length) {

            apresentarMensagemLista(
                lista,
                'Ainda não existem notas do laboratório.'
            );

            return;
        }

        notasVisiveis.forEach(nota => {

            const cartao = document.createElement('div');

            cartao.className = 'note-card';

            const cabecalho = document.createElement('div');

            cabecalho.className = 'note-header';

            const autor = document.createElement('strong');

            autor.textContent = nota.autor || 'Laboratório';

            const data = document.createElement('span');

            data.textContent = formatarData(nota.data_criacao);

            const conteudo = document.createElement('p');

            conteudo.textContent = nota.conteudo;

            cabecalho.append(autor, data);

            cartao.append(cabecalho, conteudo);

            lista.appendChild(cartao);
        });

    } catch (erro) {

        console.error('Erro nas notas:', erro);

        apresentarMensagemLista(
            lista,
            'Não foi possível carregar as notas.'
        );
    }
}


// =====================================
// 17. ENVIAR FOTOGRAFIAS E FICHEIROS
// =====================================

async function enviarAnexos(input, tipo, idMensagem) {

    if (envioEmCurso || !input.files.length) return;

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
                            Authorization: `Bearer ${token}`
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

        if (erros.length) {

            mensagem.className = 'erro';

            mensagem.textContent =
                `${enviados} ficheiro(s) enviado(s). ` +
                erros.join(' | ');

        } else {

            mensagem.className = 'sucesso';

            mensagem.textContent = 'Ficheiros enviados com sucesso!';
        }

        if (tipo === 'fotografias') {
            await carregarFotografias();
        } else {
            await carregarFicheiros();
        }

        if (window.lucide) lucide.createIcons();

    } finally {

        input.value = '';

        envioEmCurso = false;

        inputFotografias.disabled = false;
        inputFicheiros.disabled = false;
    }
}


// =====================================
// 18. EVENTOS DE ENVIO
// =====================================

inputFotografias.addEventListener('change', () => {

    enviarAnexos(
        inputFotografias,
        'fotografias',
        'photos-message'
    );
});


inputFicheiros.addEventListener('change', () => {

    enviarAnexos(
        inputFicheiros,
        'ficheiros',
        'files-message'
    );
});


// =====================================
// 19. INICIALIZAR PÁGINA
// =====================================

verificarSessao();
