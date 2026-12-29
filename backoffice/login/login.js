
// ==============================
// ELEMENTOS DOS POPUPS
// ==============================

const loginModal = document.getElementById('login-modal');
const recoveryModal = document.getElementById('recovery-modal');

const openLoginButtons = document.querySelectorAll(
    '[data-open-login], #open-login'
);

const closeLoginButton = document.getElementById('close-login');
const closeRecovery = document.getElementById('close-recovery');
const backToLogin = document.getElementById('back-to-login');


// ==============================
// ABRIR POPUP DE LOGIN
// ==============================

openLoginButtons.forEach(button => {

    button.addEventListener('click', (event) => {

        event.preventDefault();

        loginModal.classList.add('is-open');
        document.body.classList.add('modal-open');

        const emailInput =
            document.getElementById('login-email') ||
            document.getElementById('email');

        if (emailInput) {
            emailInput.focus();
        }

    });

});


// ==============================
// FECHAR POPUP DE LOGIN
// ==============================

function closeLoginModal() {

    loginModal.classList.remove('is-open');

    if (!recoveryModal.classList.contains('is-open')) {
        document.body.classList.remove('modal-open');
    }

}

if (closeLoginButton) {
    closeLoginButton.addEventListener('click', closeLoginModal);
}


// ==============================
// TECLA ESCAPE
// ==============================

document.addEventListener('keydown', (event) => {

    if (event.key === 'Escape') {

        if (loginModal.classList.contains('is-open')) {
            closeLoginModal();
        }

        if (recoveryModal.classList.contains('is-open')) {
            closeRecoveryModal();
        }

    }

});


// ==============================
// SELEÇÃO DO TIPO DE UTILIZADOR
// ==============================

const userTypes = document.querySelectorAll('.user-type');

let selectedRole = 'cliente';

userTypes.forEach(button => {

    button.addEventListener('click', () => {

        userTypes.forEach(item => {
            item.classList.remove('active');
        });

        button.classList.add('active');

        selectedRole = button.dataset.role;

        console.log('Perfil selecionado:', selectedRole);

    });

});


// ==============================
// MOSTRAR / ESCONDER PALAVRA-PASSE
// ==============================

const passwordInput = document.getElementById('password');
const togglePassword = document.getElementById('toggle-password');

if (togglePassword && passwordInput) {

    togglePassword.addEventListener('click', () => {

        if (passwordInput.type === 'password') {

            passwordInput.type = 'text';
            togglePassword.textContent = 'Esconder';

        } else {

            passwordInput.type = 'password';
            togglePassword.textContent = 'Mostrar';

        }

    });

}


// ==============================
// FORMULÁRIO DE LOGIN (ligado à API)
// ==============================

// Endereço da API (quando a API estiver online, muda-se aqui)
const LOGIN_API_URL = 'http://localhost:3000';

// Pasta "backoffice", calculada a partir da localização deste ficheiro.
// Assim os endereços funcionam tanto no index.html (raiz) como no login.html de teste.
const PASTA_BACKOFFICE = new URL('../', document.currentScript.src).href;

// Página inicial de cada perfil depois de iniciar sessão
const AREA_DO_PERFIL = {
    administrador: 'dashboard/dashboard.html',
    colaborador: 'colaborador/dashboard.html',
    cliente: 'cliente/dashboard.html'
};

// Nome de cada perfil, para as mensagens de erro
const NOME_DO_PERFIL = {
    cliente: 'Cliente',
    colaborador: 'Colaborador',
    administrador: 'Administrador'
};

const loginForm = document.getElementById('login-form');

// Mostra uma mensagem de erro dentro do formulário (cria a caixa se ainda não existir)
function mostrarErroLogin(texto) {
    let caixa = document.getElementById('login-erro');
    if (!caixa) {
        caixa = document.createElement('p');
        caixa.id = 'login-erro';
        caixa.setAttribute('role', 'alert');
        caixa.style.color = '#c0392b';
        caixa.style.fontSize = '14px';
        caixa.style.margin = '12px 0 0';
        loginForm.appendChild(caixa);
    }
    caixa.textContent = texto;
}

if (loginForm) {

    loginForm.addEventListener('submit', async (event) => {

        event.preventDefault();

        const emailInput =
            document.getElementById('login-email') ||
            document.getElementById('email');

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            mostrarErroLogin('Por favor, preencha todos os campos.');
            return;
        }

        const botao = loginForm.querySelector('button[type="submit"]');
        botao.disabled = true;
        mostrarErroLogin('');

        try {
            // Pedido POST à API com o email e a palavra-passe
            const resposta = await fetch(LOGIN_API_URL + '/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const dados = await resposta.json();

            // Códigos de resposta da API:
            //   200 OK           -> login correto, a resposta traz o token e o utilizador
            //   400 Bad Request  -> faltou o email ou a palavra-passe
            //   401 Unauthorized -> email ou palavra-passe errados (ou conta desativada)
            //   500              -> erro no servidor (por exemplo, sem ligação à base de dados)
            if (!resposta.ok) {
                throw new Error(dados.erro || 'Não foi possível iniciar sessão.');
            }

            // O perfil vem da conta. Tem de corresponder ao separador escolhido.
            if (dados.utilizador.perfil !== selectedRole) {
                throw new Error(
                    'Esta conta não tem acesso à área de ' + NOME_DO_PERFIL[selectedRole] +
                    '. Escolha o separador ' + (NOME_DO_PERFIL[dados.utilizador.perfil] || '') + '.'
                );
            }

            // Guardar a sessão no browser.
            // As páginas do backoffice (js/api.js) usam estes dois nomes.
            localStorage.setItem('token', dados.token);
            localStorage.setItem('utilizador', JSON.stringify(dados.utilizador));

            // Ir para a área do perfil
            window.location.href = PASTA_BACKOFFICE + AREA_DO_PERFIL[dados.utilizador.perfil];

        } catch (erro) {

            // fetch falha antes de haver resposta quando a API não está a correr
            if (erro instanceof TypeError) {
                mostrarErroLogin('Não foi possível contactar o servidor. Confirme que a API está a correr.');
            } else {
                mostrarErroLogin(erro.message);
            }

        } finally {
            botao.disabled = false;
        }

    });

}


// ==============================
// RECUPERAÇÃO DA PALAVRA-PASSE
// ==============================

const forgotPassword = document.getElementById('forgot-password');

const recoveryForm = document.getElementById('recovery-form');
const recoveryMessage = document.getElementById('recovery-message');


// Abrir recuperação

if (forgotPassword) {

    forgotPassword.addEventListener('click', (event) => {

        event.preventDefault();

        loginModal.classList.remove('is-open');
        recoveryModal.classList.add('is-open');

    });

}


// Fechar recuperação

function closeRecoveryModal() {

    recoveryModal.classList.remove('is-open');

    if (!loginModal.classList.contains('is-open')) {
        document.body.classList.remove('modal-open');
    }

}

if (closeRecovery) {
    closeRecovery.addEventListener('click', closeRecoveryModal);
}


// Voltar ao login

if (backToLogin) {

    backToLogin.addEventListener('click', (event) => {

        event.preventDefault();

        recoveryModal.classList.remove('is-open');
        loginModal.classList.add('is-open');

    });

}


// Enviar pedido de recuperação

if (recoveryForm) {

    recoveryForm.addEventListener('submit', (event) => {

        event.preventDefault();

        const email = document.getElementById('recovery-email').value.trim();

        // A API não envia emails: a palavra-passe é redefinida pelo administrador
        recoveryMessage.textContent =
            'Para recuperar o acesso da conta ' + email +
            ', contacte o laboratório. O administrador irá definir uma nova palavra-passe.';

    });

}


// ==============================
// CRIAR CONTA
// ==============================

const createAccount = document.getElementById('create-account');

if (createAccount) {

    createAccount.addEventListener('click', (event) => {

        event.preventDefault();

        // As contas de cliente são criadas pelo laboratório (administrador)
        alert('Para criar uma conta de cliente, contacte o laboratório.');

    });

}
