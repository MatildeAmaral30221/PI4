// ======================================================
// 1. VARIÁVEIS
// ======================================================

let dadosColaborador = null;
let dadosUtilizador = null;


// ======================================================
// 2. TERMINAR SESSÃO
// ======================================================

function terminarSessao() {

    limparSessao();

    window.location.replace(URL_LOGIN);

}

document.getElementById('botao-sair')
    .addEventListener('click', terminarSessao);


// ======================================================
// 3. MENSAGENS
// ======================================================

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


// ======================================================
// 4. VERIFICAR SESSÃO
// ======================================================

async function verificarSessao() {

    if (!obterToken()) {

        terminarSessao();
        return;

    }

    try {

        const dados = await pedidoApi('GET', '/auth/me');

        dadosUtilizador = dados.utilizador || dados;

        if (dadosUtilizador.perfil !== 'colaborador') {

            terminarSessao();
            return;

        }

        await carregarPerfil();

    } catch (erro) {

        mostrarMensagem(
            'profile-message',
            erro.message,
            'erro'
        );

    }

}


// ======================================================
// 5. CARREGAR PERFIL
// ======================================================

async function carregarPerfil() {

    dadosColaborador = await pedidoApi(
        'GET',
        '/colaboradores/me'
    );

    apresentarPerfil();

}


// ======================================================
// 6. APRESENTAR DADOS DO COLABORADOR
// ======================================================

function escrever(id, valor) {

    document.getElementById(id).textContent =
        valor || '—';

}

function obterPermissoes() {

    return dadosColaborador.permissao_recepcionista
        ? 'Rececionista (pode aceitar trabalhos)'
        : 'Execução de trabalhos';

}

function apresentarPerfil() {

    const nome = dadosColaborador.nome;
    const email = dadosColaborador.email;

    const funcao =
        dadosColaborador.funcao || 'Não definida';

    const permissoes = obterPermissoes();

    const ativo = dadosColaborador.ativo === true;

    const estado = ativo ? 'Ativa' : 'Inativa';

    const letras = iniciais(nome);

    // Cabeçalho da página

    escrever('nome-utilizador', nome);
    escrever('avatar', letras);

    // Cabeçalho do perfil

    escrever('profile-avatar', letras);
    escrever('profile-name', nome);

    // Dados pessoais

    escrever('profile-full-name', nome);
    escrever('profile-email', email);
    escrever('profile-role', 'Colaborador');
    escrever('profile-function', funcao);
    escrever('profile-permissions', permissoes);
    escrever('profile-status', estado);

    // Cor do estado da conta

    const elementoEstado =
        document.getElementById('profile-status');

    elementoEstado.classList.toggle(
        'profile-status-active',
        ativo
    );

    elementoEstado.classList.toggle(
        'profile-status-inactive',
        !ativo
    );

    // Ativar botões apenas se a conta estiver ativa

    document.getElementById('open-password')
        .disabled = !ativo;

    document.getElementById('open-edit-profile')
        .disabled = !ativo;

    // Atualizar os dados guardados na sessão

    const sessao = utilizadorAtual() || {};

    guardarSessao(obterToken(), {

        ...sessao,
        nome: nome,
        email: email,
        perfil: 'colaborador',
        id_colaborador: dadosColaborador.id_colaborador,
        id_utilizador: dadosColaborador.id_utilizador

    });

}


// ======================================================
// 7. ABRIR E FECHAR POPUPS
// ======================================================

function abrirModal(id) {

    const modal = document.getElementById(id);

    modal.hidden = false;

    document.body.classList.add('profile-modal-open');

    const primeiroCampo = modal.querySelector(
        'input:not([readonly]):not([disabled])'
    );

    if (primeiroCampo) {

        primeiroCampo.focus();

    } else {

        modal.querySelector('button')?.focus();

    }

}

function fecharModal(id) {

    document.getElementById(id).hidden = true;

    document.body.classList.remove('profile-modal-open');

}


// ======================================================
// 8. ABRIR POPUP ALTERAR PALAVRA-PASSE
// ======================================================

document.getElementById('open-password')
    .addEventListener('click', () => {

        document.getElementById('password-form').reset();

        esconderMensagem('password-message');

        abrirModal('password-modal');

    });

function fecharPassword() {

    document.getElementById('password-form').reset();

    esconderMensagem('password-message');

    fecharModal('password-modal');

}

document.getElementById('close-password')
    .addEventListener('click', fecharPassword);

document.getElementById('cancel-password')
    .addEventListener('click', fecharPassword);


// ======================================================
// 9. ALTERAR PALAVRA-PASSE
// ======================================================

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
                'A palavra-passe deve ter pelo menos 8 caracteres.',
                'erro'
            );

            return;

        }

        if (new TextEncoder().encode(nova).length > 72) {

            mostrarMensagem(
                'password-message',
                'A palavra-passe é demasiado longa.',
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

            fecharPassword();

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


// ======================================================
// 10. ABRIR POPUP EDITAR DADOS
// ======================================================

document.getElementById('open-edit-profile')
    .addEventListener('click', () => {

        if (!dadosColaborador || !dadosColaborador.ativo) {
            return;
        }

        esconderMensagem('edit-profile-message');

        document.getElementById('edit-name').value =
            dadosColaborador.nome || '';

        document.getElementById('edit-email').value =
            dadosColaborador.email || '';

        document.getElementById('edit-role').value =
            'Colaborador';

        document.getElementById('edit-function').value =
            dadosColaborador.funcao || 'Não definida';

        document.getElementById('edit-permissions').value =
            obterPermissoes();

        document.getElementById('edit-status').value =
            dadosColaborador.ativo ? 'Ativa' : 'Inativa';

        // Apenas o nome pode ser alterado

        document.getElementById('edit-name')
            .readOnly = false;

        // Bloquear os restantes campos

        document.getElementById('edit-email')
            .readOnly = true;

        document.getElementById('edit-role')
            .readOnly = true;

        document.getElementById('edit-function')
            .readOnly = true;

        document.getElementById('edit-permissions')
            .readOnly = true;

        document.getElementById('edit-status')
            .readOnly = true;

        document.getElementById('save-profile')
            .disabled = false;

        abrirModal('edit-profile-modal');

    });


// ======================================================
// 11. FECHAR POPUP EDITAR DADOS
// ======================================================

function fecharEdicao() {

    esconderMensagem('edit-profile-message');

    fecharModal('edit-profile-modal');

}

document.getElementById('close-edit-profile')
    .addEventListener('click', fecharEdicao);

document.getElementById('cancel-edit-profile')
    .addEventListener('click', fecharEdicao);


// ======================================================
// 12. GUARDAR ALTERAÇÕES DO PERFIL
// ======================================================

document.getElementById('edit-profile-form')
    .addEventListener('submit', async (evento) => {

        evento.preventDefault();

        esconderMensagem('edit-profile-message');

        if (!dadosColaborador || !dadosColaborador.ativo) {
            return;
        }

        const nome = document.getElementById(
            'edit-name'
        ).value.trim();

        const nomeValido = /^[\p{L}\p{M}\s.'’-]+$/u;

        if (
            !nome ||
            nome.length > 150 ||
            !nomeValido.test(nome) ||
            !/\p{L}/u.test(nome)
        ) {

            mostrarMensagem(
                'edit-profile-message',
                'Introduza um nome válido.',
                'erro'
            );

            return;

        }

        if (nome === dadosColaborador.nome) {

            mostrarMensagem(
                'edit-profile-message',
                'Não foram efetuadas alterações.',
                'erro'
            );

            return;

        }

        const botao = document.getElementById('save-profile');

        botao.disabled = true;
        botao.textContent = 'A guardar...';

        try {

            // Enviar exclusivamente o nome

            const resposta = await pedidoApi(
                'PUT',
                '/colaboradores/me',
                { nome: nome }
            );

            dadosColaborador.nome = resposta.utilizador.nome;

            apresentarPerfil();

            fecharEdicao();

            mostrarMensagem(
                'profile-message',
                'Dados atualizados com sucesso!',
                'sucesso'
            );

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


// ======================================================
// 13. ABRIR POPUP RECUPERAR PALAVRA-PASSE
// ======================================================

document.getElementById('forgot-password')
    .addEventListener('click', () => {

        fecharPassword();

        esconderMensagem('recovery-message');

        document.getElementById('recovery-email').value =
            dadosColaborador?.email || '';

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


// ======================================================
// 14. ENVIAR EMAIL DE RECUPERAÇÃO
// ======================================================

document.getElementById('recovery-form')
    .addEventListener('submit', async (evento) => {

        evento.preventDefault();

        esconderMensagem('recovery-message');

        const email = dadosColaborador?.email;

        if (!email) {

            mostrarMensagem(
                'recovery-message',
                'Não foi possível identificar o email da conta.',
                'erro'
            );

            return;

        }

        const botao = evento.currentTarget.querySelector(
            'button[type="submit"]'
        );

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

                    body: JSON.stringify({
                        email: email
                    })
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
                dados.mensagem ||
                'Se existir uma conta associada, serão enviadas instruções de recuperação.',
                'sucesso'
            );

        } catch (erro) {

            mostrarMensagem(
                'recovery-message',
                erro.message,
                'erro'
            );

        } finally {

            botao.disabled = false;
            botao.textContent = 'Enviar instruções';

        }

    });


// ======================================================
// 15. FECHAR POPUPS COM A TECLA ESC
// ======================================================

document.addEventListener('keydown', (evento) => {

    if (evento.key === 'Escape') {

        fecharPassword();

        fecharModal('recovery-modal');

        fecharEdicao();

    }

});


// ======================================================
// 16. INICIAR PÁGINA
// ======================================================

verificarSessao();