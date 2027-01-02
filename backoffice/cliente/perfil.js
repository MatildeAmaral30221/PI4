// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';

const token = localStorage.getItem('token');

let dadosCliente = null;
let dadosUtilizador = null;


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
            Authorization: `Bearer ${token}`
        }
    };

    if (dados !== null) {

        opcoes.headers['Content-Type'] = 'application/json';

        opcoes.body = JSON.stringify(dados);

    }

    const resposta = await fetch(
        `${API_URL}${caminho}`,
        opcoes
    );

    const resultado = await resposta.json().catch(() => ({}));

    if (resposta.status === 401) {

        terminarSessao();

        throw new Error('A sua sessão expirou.');

    }

    if (!resposta.ok) {

        throw new Error(
            resultado.erro ||
            'Não foi possível realizar a operação.'
        );

    }

    return resultado;

}


// =====================================
// 4. MENSAGENS DE SUCESSO E ERRO
// =====================================

function mostrarMensagem(id, texto, tipo) {

    const elemento = document.getElementById(id);

    elemento.textContent = texto;

    elemento.className = `profile-message ${tipo}`;

    elemento.hidden = false;

}

function esconderMensagem(id) {

    const elemento = document.getElementById(id);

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

        dadosUtilizador = dados.utilizador || dados;

        if (dadosUtilizador.perfil !== 'cliente') {

            terminarSessao();

            return;

        }

        await carregarPerfil();

    } catch (erro) {

        console.error('Erro ao carregar perfil:', erro);

        mostrarMensagem(
            'profile-message',
            erro.message,
            'erro'
        );

    }

}


// =====================================
// 6. CARREGAR DADOS DO CLIENTE
// =====================================

async function carregarPerfil() {

    dadosCliente = await pedidoApi(
        'GET',
        '/clientes/me'
    );

    apresentarPerfil();

}


// =====================================
// 7. OBTER INICIAIS
// =====================================

function obterIniciais(nome) {

    return (nome || 'Cliente')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(parte => parte.charAt(0))
        .join('')
        .toUpperCase();

}


// =====================================
// 8. APRESENTAR DADOS DO PERFIL
// =====================================

function apresentarPerfil() {

    const nomeEntidade =
        dadosCliente.nome_entidade || 'Cliente';

    const nomeResponsavel =
        dadosCliente.nome_responsavel ||
        dadosUtilizador.nome ||
        '—';

    const iniciais = obterIniciais(nomeEntidade);


    // Cabeçalho superior

    document.getElementById('client-name')
        .textContent = nomeEntidade;

    document.getElementById('user-avatar')
        .textContent = iniciais;


    // Cartão preto

    document.getElementById('profile-avatar')
        .textContent = iniciais;

    document.getElementById('profile-name')
        .textContent = nomeEntidade;


    // Dados pessoais e da entidade

    document.getElementById('profile-responsible')
        .textContent = nomeResponsavel;

    document.getElementById('profile-entity')
        .textContent = nomeEntidade;

    document.getElementById('profile-nif')
        .textContent = dadosCliente.nif || 'Não indicado';

    document.getElementById('profile-phone')
        .textContent = dadosCliente.telefone || 'Não indicado';

    document.getElementById('profile-email')
        .textContent = dadosCliente.email || 'Não indicado';

    document.getElementById('profile-login-email')
        .textContent =
            dadosCliente.email_login ||
            dadosUtilizador.email ||
            'Não indicado';

    document.getElementById('profile-status')
        .textContent =
            dadosCliente.ativo === true
                ? 'Ativa'
                : dadosCliente.ativo === false
                    ? 'Inativa'
                    : 'Não disponível';

    document.getElementById('open-password').disabled =
        dadosCliente.ativo !== true;

    document.getElementById('open-edit-profile').disabled =
        dadosCliente.ativo !== true;

}

// =====================================
// 9. ABRIR E FECHAR POPUPS
// =====================================

function abrirModal(id) {

    const modal = document.getElementById(id);

    modal.hidden = false;

    document.body.classList.add('profile-modal-open');

    const primeiroCampo = modal.querySelector('input');

    if (primeiroCampo) {

        primeiroCampo.focus();

    }

}

function fecharModal(id) {

    document.getElementById(id).hidden = true;

    document.body.classList.remove('profile-modal-open');

}


// =====================================
// 10. POPUP ALTERAR PALAVRA-PASSE
// =====================================

document.getElementById('open-password')
    .addEventListener('click', () => {

        document.getElementById('password-form').reset();

        esconderMensagem('password-message');

        abrirModal('password-modal');

    });


document.getElementById('close-password')
    .addEventListener('click', () => {

        fecharModal('password-modal');

        document.getElementById('password-form').reset();

    });


document.getElementById('cancel-password')
    .addEventListener('click', () => {

        fecharModal('password-modal');

        document.getElementById('password-form').reset();

    });


// =====================================
// 11. VALIDAR NOVA PALAVRA-PASSE
// =====================================

document.getElementById('password-form')
    .addEventListener('submit', async (evento) => {

        evento.preventDefault();

        esconderMensagem('password-message');

        const atual = document.getElementById(
            'current-password'
        ).value;

        const nova = document.getElementById(
            'new-password'
        ).value;

        const confirmar = document.getElementById(
            'confirm-password'
        ).value;


        if (!atual || !nova || !confirmar) {

            mostrarMensagem(
                'password-message',
                'Preencha todos os campos.',
                'erro'
            );

            return;

        }


        if (nova.length < 8) {

            mostrarMensagem(
                'password-message',
                'A nova palavra-passe deve ter pelo menos 8 caracteres.',
                'erro'
            );

            return;

        }


        if (nova !== confirmar) {

            mostrarMensagem(
                'password-message',
                'As palavras-passe não coincidem.',
                'erro'
            );

            return;

        }


        if (atual === nova) {

            mostrarMensagem(
                'password-message',
                'A nova palavra-passe deve ser diferente da atual.',
                'erro'
            );

            return;

        }

                const botao = evento.currentTarget.querySelector(
            'button[type="submit"]'
        );

        botao.disabled = true;
        botao.textContent = 'A guardar...';

        try {

            await pedidoApi(
                'PATCH',
                '/utilizadores/me/password',
                {
                    password_atual: atual,
                    password_nova: nova
                }
            );

            document.getElementById('password-form').reset();

            fecharModal('password-modal');

            mostrarMensagem(
                'profile-message',
                'Palavra-passe alterada com sucesso!',
                'sucesso'
            );

        } catch (erro) {

            mostrarMensagem(
                'password-message',
                erro.message,
                'erro'
            );

        } finally {

            botao.disabled = false;
            botao.textContent = 'Guardar palavra-passe';

        }

    });


// =====================================
// 12. POPUP EDITAR DADOS
// =====================================

document.getElementById('open-edit-profile')
    .addEventListener('click', () => {

        if (!dadosCliente || !dadosUtilizador) return;

        esconderMensagem('edit-profile-message');


        document.getElementById('edit-responsible')
            .value = dadosCliente.nome_responsavel ||
                    dadosUtilizador.nome || '';

        document.getElementById('edit-entity')
            .value = dadosCliente.nome_entidade || '';

        document.getElementById('edit-nif')
            .value = dadosCliente.nif || '';

        document.getElementById('edit-phone')
            .value = dadosCliente.telefone || '';

        document.getElementById('edit-email')
            .value = dadosCliente.email || '';


        abrirModal('edit-profile-modal');

    });


document.getElementById('close-edit-profile')
    .addEventListener('click', () => {

        fecharModal('edit-profile-modal');

    });


document.getElementById('cancel-edit-profile')
    .addEventListener('click', () => {

        fecharModal('edit-profile-modal');

    });


// =====================================
// 13. VALIDAR E GUARDAR DADOS DO PERFIL
// =====================================

document.getElementById('edit-profile-form')
    .addEventListener('submit', async (evento) => {

        evento.preventDefault();

        esconderMensagem('edit-profile-message');

        const nome = document.getElementById(
            'edit-responsible'
        ).value.trim();

        const entidade = document.getElementById(
            'edit-entity'
        ).value.trim();

        const telefone = document.getElementById(
            'edit-phone'
        ).value.trim();

        const email = document.getElementById(
            'edit-email'
        ).value.trim();


        // Validar campos obrigatórios

        if (!nome || !entidade) {

            mostrarMensagem(
                'edit-profile-message',
                'Preencha o nome do responsável e da entidade.',
                'erro'
            );

            return;

        }


        // Validar nome do responsável

        if (!/^[\p{L}\p{M}\s.'’\-]+$/u.test(nome)) {

            mostrarMensagem(
                'edit-profile-message',
                'Introduza um nome válido.',
                'erro'
            );

            return;

        }


        // Validar nome da entidade

        if (!/^[\p{L}\p{M}\s.'’\-]+$/u.test(entidade)) {

            mostrarMensagem(
                'edit-profile-message',
                'Introduza um nome de entidade válido.',
                'erro'
            );

            return;

        }


        // Validar telefone

        if (telefone && !/^\+?[0-9\s()-]{9,20}$/.test(telefone)) {

            mostrarMensagem(
                'edit-profile-message',
                'Introduza um número de telefone válido.',
                'erro'
            );

            return;

        }


        // Validar email

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            mostrarMensagem(
                'edit-profile-message',
                'Introduza um email válido.',
                'erro'
            );

            return;

        }


        // Botão guardar

        const botao = evento.currentTarget.querySelector(
            'button[type="submit"]'
        );

        botao.disabled = true;
        botao.textContent = 'A guardar...';


        // Guardar alterações na base de dados

        try {

            await pedidoApi(
                'PUT',
                '/clientes/me',
                {
                    nome: nome,
                    nome_entidade: entidade,
                    telefone: telefone,
                    email: email
                }
            );

            fecharModal('edit-profile-modal');

            mostrarMensagem(
                'profile-message',
                'Dados atualizados com sucesso!',
                'sucesso'
            );

            try {

                await carregarPerfil();

            } catch (erro) {

                mostrarMensagem(
                    'profile-message',
                    'Os dados foram guardados. Atualize a página para os visualizar.',
                    'sucesso'
                );

            }

        } catch (erro) {

            mostrarMensagem(
                'edit-profile-message',
                erro.message,
                'erro'
            );

        } finally {

            botao.disabled = false;
            botao.textContent = 'Guardar alterações';

        }

    });

// =====================================
// RECUPERAR PALAVRA-PASSE
// =====================================

document.getElementById('forgot-password')
    .addEventListener('click', () => {

        document.getElementById('password-form').reset();

        fecharModal('password-modal');

        esconderMensagem('recovery-message');

        document.getElementById('recovery-email').value =
            dadosCliente.email_login ||
            dadosUtilizador.email || '';

        abrirModal('recovery-modal');

    });


document.getElementById('close-recovery')
    .addEventListener('click', () => {

        fecharModal('recovery-modal');

    });


document.getElementById('back-to-password')
    .addEventListener('click', () => {

        fecharModal('recovery-modal');

        esconderMensagem('password-message');

        abrirModal('password-modal');

    });


document.getElementById('recovery-form')
    .addEventListener('submit', async (evento) => {

        evento.preventDefault();

        esconderMensagem('recovery-message');

        const email = document.getElementById(
            'recovery-email'
        ).value.trim();

        const botao = evento.currentTarget.querySelector(
            'button[type="submit"]'
        );

        if (!email) {

            mostrarMensagem(
                'recovery-message',
                'Introduza o seu email.',
                'erro'
            );

            return;
        }

        botao.disabled = true;
        botao.textContent = 'A enviar...';

        try {

            const resposta = await fetch(
                `${API_URL}/auth/recuperar-password`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({ email })
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok) {

                throw new Error(
                    dados.erro ||
                    'Não foi possível enviar o pedido.'
                );
            }

            mostrarMensagem(
                'recovery-message',
                'Se o email estiver associado a uma conta, receberá um link para redefinir a sua palavra-passe. Verifique também a pasta de spam.',
                'sucesso'
            );

        } catch (erro) {

            mostrarMensagem(
                'recovery-message',
                erro.message === 'Failed to fetch'
                    ? 'Não foi possível contactar o servidor.'
                    : erro.message,
                'erro'
            );

        } finally {

            botao.disabled = false;
            botao.textContent = 'Enviar instruções';

        }

    });

// =====================================
// 14. FECHAR POPUPS COM ESC
// =====================================

document.addEventListener('keydown', (evento) => {

    if (evento.key !== 'Escape') return;

    if (!document.getElementById('password-modal').hidden) {

        fecharModal('password-modal');

        document.getElementById('password-form').reset();

    }

    if (!document.getElementById('edit-profile-modal').hidden) {

        fecharModal('edit-profile-modal');

    }

    if (!document.getElementById('recovery-modal').hidden) {

    fecharModal('recovery-modal');

}

});


// =====================================
// 15. INICIALIZAR
// =====================================

verificarSessao();