
// ==============================
// SELEÇÃO DO TIPO DE UTILIZADOR
// ==============================

const userTypes = document.querySelectorAll('.user-type');

let selectedRole = 'cliente';

userTypes.forEach(button => {

    button.addEventListener('click', () => {

        // Retirar a seleção dos restantes botões
        userTypes.forEach(item => {
            item.classList.remove('active');
        });

        // Selecionar o botão clicado
        button.classList.add('active');

        // Guardar o perfil selecionado
        selectedRole = button.dataset.role;

        console.log('Perfil selecionado:', selectedRole);

    });

});


// ==============================
// FORMULÁRIO DE LOGIN
// ==============================

const loginForm = document.getElementById('login-form');

loginForm.addEventListener('submit', (event) => {

    // Impedir o envio automático do formulário
    event.preventDefault();

    // Obter os valores dos campos
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    // Verificar se os campos estão preenchidos
    if (!email || !password) {
        alert('Por favor, preencha todos os campos.');
        return;
    }

    // Por enquanto, a autenticação ainda não está ligada à API
    alert(
        'Formulário preenchido!\n' +
        'Perfil selecionado: ' + selectedRole + '\n' +
        'A autenticação será implementada posteriormente.'
    );

});


// ==============================
// RECUPERAÇÃO DA PALAVRA-PASSE
// ==============================

const forgotPassword = document.getElementById('forgot-password');

forgotPassword.addEventListener('click', (event) => {

    event.preventDefault();

    alert('A funcionalidade de recuperação da palavra-passe será implementada posteriormente.');

});


// ==============================
// CRIAR CONTA
// ==============================

const createAccount = document.getElementById('create-account');

createAccount.addEventListener('click', (event) => {

    event.preventDefault();

    alert('O formulário de criação de conta será implementado posteriormente.');

});

// ==============================
// MOSTRAR / ESCONDER PALAVRA-PASSE
// ==============================

const passwordInput = document.getElementById('password');
const togglePassword = document.getElementById('toggle-password');

togglePassword.addEventListener('click', () => {

    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        togglePassword.textContent = 'Esconder';
    } else {
        passwordInput.type = 'password';
        togglePassword.textContent = 'Mostrar';
    }

});

/* ==============================
   ABRIR E FECHAR O POPUP
============================== */

const loginModal = document.getElementById('login-modal');

const openLoginButton = document.getElementById('open-login');

const closeLoginButton = document.getElementById('close-login');


// Abrir popup
openLoginButton.addEventListener('click', () => {

    loginModal.classList.add('is-open');

    document.body.classList.add('modal-open');

    document.getElementById('email').focus();

});


// Fechar popup
function closeLoginModal() {

    loginModal.classList.remove('is-open');

    document.body.classList.remove('modal-open');

}


// Clicar no X
closeLoginButton.addEventListener('click', closeLoginModal);

// Fechar com a tecla Escape
document.addEventListener('keydown', (event) => {

    if (event.key === 'Escape' &&
        loginModal.classList.contains('is-open')) {

        closeLoginModal();

    }

});
