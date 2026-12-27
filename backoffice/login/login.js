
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
// FORMULÁRIO DE LOGIN
// ==============================

const loginForm = document.getElementById('login-form');

if (loginForm) {

    loginForm.addEventListener('submit', (event) => {

        event.preventDefault();

        const emailInput =
            document.getElementById('login-email') ||
            document.getElementById('email');

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {

            alert('Por favor, preencha todos os campos.');
            return;

        }

        alert(
            'Formulário preenchido!\n' +
            'Perfil selecionado: ' + selectedRole + '\n' +
            'A autenticação será implementada posteriormente.'
        );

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

        recoveryMessage.textContent =
            'Pedido de recuperação preparado para: ' + email;

    });

}


// ==============================
// CRIAR CONTA
// ==============================

const createAccount = document.getElementById('create-account');

if (createAccount) {

    createAccount.addEventListener('click', (event) => {

        event.preventDefault();

        alert('O formulário de criação de conta será implementado posteriormente.');

    });

}
