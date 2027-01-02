// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';

const token = localStorage.getItem('token');

const formulario = document.getElementById('message-form');
const listaMensagens = document.getElementById('messages-list');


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

async function pedidoApi(metodo, caminho, dados = null) {

    const opcoes = {
        method: metodo,
        headers: {
            'Authorization': `Bearer ${token}`
        }
    };

    if (dados) {
        opcoes.headers['Content-Type'] = 'application/json';
        opcoes.body = JSON.stringify(dados);
    }

    const resposta = await fetch(`${API_URL}${caminho}`, opcoes);

    const resultado = await resposta.json().catch(() => ({}));

    if (resposta.status === 401) {
        terminarSessao();
        throw new Error('A sua sessão expirou.');
    }

    if (!resposta.ok) {
        throw new Error(
            resultado.erro || 'Não foi possível realizar a operação.'
        );
    }

    return resultado;
}


// =====================================
// 4. MENSAGENS DE FEEDBACK
// =====================================

function mostrarFeedback(elementoId, texto, tipo) {

    const elemento = document.getElementById(elementoId);

    elemento.textContent = texto;
    elemento.className = `message-feedback ${tipo}`;
    elemento.hidden = false;
}


function esconderFeedback(elementoId) {

    const elemento = document.getElementById(elementoId);

    elemento.hidden = true;
    elemento.textContent = '';
}


// =====================================
// 5. VERIFICAR SESSÃO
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

        await carregarMensagens();

        destacarMensagem();

    } catch (erro) {

        console.error('Erro ao carregar dados:', erro);

        mostrarFeedback(
            'messages-feedback',
            erro.message,
            'erro'
        );
    }
}


// =====================================
// 6. APRESENTAR DADOS DO CLIENTE
// =====================================

function apresentarCliente(cliente) {

    const nome = cliente.nome_entidade || 'Cliente';

    document.getElementById('client-name').textContent = nome;

    const iniciais = nome
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(p => p.charAt(0))
        .join('')
        .toUpperCase();

    document.getElementById('user-avatar').textContent = iniciais;
}


// =====================================
// 7. FORMATAR DATA
// =====================================

function formatarData(data) {

    if (!data) return 'Data indisponível';

    const dataFormatada = new Date(data);

    if (isNaN(dataFormatada.getTime())) {
        return 'Data indisponível';
    }

    return dataFormatada.toLocaleString('pt-PT', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}


// =====================================
// 8. CARREGAR MENSAGENS
// =====================================

async function carregarMensagens() {

    listaMensagens.innerHTML = '';

    const carregamento = document.createElement('p');

    carregamento.className = 'messages-loading';
    carregamento.textContent = 'A carregar mensagens...';

    listaMensagens.appendChild(carregamento);

    try {

        const mensagens = await pedidoApi(
            'GET',
            '/mensagens/minhas'
        );

        apresentarMensagens(mensagens);

    } catch (erro) {

        console.error('Erro ao carregar mensagens:', erro);

        listaMensagens.replaceChildren();

        const elemento = document.createElement('p');

        elemento.className = 'empty-messages';
        elemento.textContent = erro.message;

        listaMensagens.appendChild(elemento);
    }
}


// =====================================
// 9. APRESENTAR HISTÓRICO
// =====================================

function apresentarMensagens(mensagens) {

    listaMensagens.replaceChildren();

    document.getElementById('messages-total').textContent =
        `${mensagens.length} ${mensagens.length === 1 ? 'mensagem' : 'mensagens'}`;

    if (!mensagens.length) {

        const vazio = document.createElement('p');

        vazio.className = 'empty-messages';
        vazio.textContent = 'Ainda não enviou nenhuma mensagem ao laboratório.';

        listaMensagens.appendChild(vazio);

        return;
    }

    mensagens.forEach(mensagem => {

        const cartao = document.createElement('article');

        cartao.className = 'message-item';

        // Identificador individual da mensagem

        cartao.id = `mensagem-${mensagem.id_mensagem}`;


        // Cabeçalho

        const cabecalho = document.createElement('div');

        cabecalho.className = 'message-item-header';

        const assunto = document.createElement('strong');

        assunto.textContent = mensagem.assunto;

        const data = document.createElement('span');

        data.className = 'message-item-date';
        data.textContent = formatarData(mensagem.data_criacao);

        cabecalho.append(assunto, data);


        // Conteúdo

        const conteudo = document.createElement('p');

        conteudo.className = 'message-item-content';
        conteudo.textContent = mensagem.mensagem;


        // Estado

        const estado = document.createElement('span');

        estado.className = 'message-status';

        if (mensagem.estado === 'respondida') {

            estado.classList.add('respondida');
            estado.textContent = 'Respondida';

        } else {

            estado.classList.add('pendente');
            estado.textContent = 'Por responder';
        }


        // Dados do remetente

        const remetente = document.createElement('div');

        remetente.className = 'message-sender';

        const nomeRemetente = document.createElement('p');

        nomeRemetente.textContent =
            'Nome: ' + (mensagem.nome_remetente || 'Não indicado');

        const emailRemetente = document.createElement('p');

        emailRemetente.textContent =
            'Email: ' + (mensagem.email_remetente || 'Não indicado');

        remetente.append(nomeRemetente, emailRemetente);

        cartao.append(cabecalho, remetente, conteudo, estado);


        // Resposta do laboratório

        if (mensagem.estado === 'respondida' && mensagem.resposta) {

            const resposta = document.createElement('div');

            resposta.className = 'message-reply';

            const tituloResposta = document.createElement('strong');

            tituloResposta.textContent = mensagem.nome_colaborador
                ? `Resposta do laboratório — ${mensagem.nome_colaborador}`
                : 'Resposta do laboratório';

            const textoResposta = document.createElement('p');

            textoResposta.textContent = mensagem.resposta;

            const dataResposta = document.createElement('span');

            dataResposta.className = 'message-item-date';

            dataResposta.textContent =
                formatarData(mensagem.data_resposta);

            resposta.append(
                tituloResposta,
                textoResposta,
                dataResposta
            );

            cartao.appendChild(resposta);
        }

        listaMensagens.appendChild(cartao);
    });
}


// =====================================
// 10. DESTACAR MENSAGEM DA NOTIFICAÇÃO
// =====================================

function destacarMensagem() {

    const parametros = new URLSearchParams(
        window.location.search
    );

    const idMensagem = parametros.get('id');

    if (!idMensagem) return;

    const cartao = document.getElementById(
        `mensagem-${idMensagem}`
    );

    if (!cartao) return;

    cartao.classList.add('message-highlight');

    cartao.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });

    setTimeout(() => {

        cartao.classList.remove('message-highlight');

    }, 5000);
}


// =====================================
// 11. CONTADOR DE CARACTERES
// =====================================

const campoMensagem = document.getElementById('message-content');

campoMensagem.addEventListener('input', () => {

    document.getElementById('character-count').textContent =
        campoMensagem.value.length;
});


// =====================================
// 12. ENVIAR MENSAGEM
// =====================================

formulario.addEventListener('submit', async (evento) => {

    evento.preventDefault();

    esconderFeedback('message-feedback');

    const nome = document.getElementById('message-name')
        .value.trim();

    const email = document.getElementById('message-email')
        .value.trim();

    const assunto = document.getElementById('message-subject')
        .value.trim();

    const mensagem = campoMensagem.value.trim();

    if (!assunto || !mensagem) {

        mostrarFeedback(
            'message-feedback',
            'Preencha o assunto e a mensagem.',
            'erro'
        );

        return;
    }

    const botao = document.getElementById('send-message-button');

    botao.disabled = true;
    botao.textContent = 'A enviar...';

    try {

        const resultado = await pedidoApi(
            'POST',
            '/mensagens',
            {
                nome,
                email,
                assunto,
                mensagem
            }
        );

        document.getElementById('message-name').value = '';
        document.getElementById('message-email').value = '';
        document.getElementById('message-subject').value = '';
        campoMensagem.value = '';

        document.getElementById('character-count').textContent = '0';

        mostrarFeedback(
            'message-feedback',
            resultado.mensagem || 'Mensagem enviada com sucesso!',
            'sucesso'
        );

        await carregarMensagens();

    } catch (erro) {

        console.error('Erro ao enviar mensagem:', erro);

        mostrarFeedback(
            'message-feedback',
            erro.message,
            'erro'
        );

    } finally {

        botao.disabled = false;

        botao.replaceChildren();

        const icone = document.createElement('i');

        icone.setAttribute('data-lucide', 'send');

        botao.append(
            icone,
            document.createTextNode(' Enviar mensagem')
        );

        if (window.lucide) lucide.createIcons();
    }
});


// =====================================
// 13. INICIALIZAR
// =====================================

verificarSessao();