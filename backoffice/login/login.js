
// ==============================
// ELEMENTOS DOS POPUPS
// ==============================

const loginModal = document.getElementById('login-modal');
const recoveryModal = document.getElementById('recovery-modal');
const registerModal = document.getElementById('register-modal');
const closeRegister = document.getElementById('close-register');
const backToLoginRegister = document.getElementById('back-to-login-register');
const registerForm = document.getElementById('register-form');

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

        if (registerModal.classList.contains('is-open')) {
            closeRegisterModal();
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
    administrador: 'administrador/dashboard.html',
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

    recoveryForm.addEventListener('submit', async (event) => {

        event.preventDefault();

        const email = document
            .getElementById('recovery-email')
            .value.trim();

        const botao = recoveryForm.querySelector(
            'button[type="submit"]'
        );

        recoveryMessage.textContent = '';

        if (!email) {

            recoveryMessage.style.color = '#c0392b';
            recoveryMessage.textContent = 'Introduza o seu email.';

            return;

        }

        botao.disabled = true;
        botao.textContent = 'A enviar...';

        try {

            const resposta = await fetch(
                'http://localhost:3000/auth/recuperar-password',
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

            recoveryMessage.style.color = '#287d3c';

            recoveryMessage.textContent =
                'Se o email estiver associado a uma conta, receberá um link para redefinir a sua palavra-passe. Verifique também a pasta de spam.';

        } catch (erro) {

            recoveryMessage.style.color = '#c0392b';

            recoveryMessage.textContent =
                erro.message === 'Failed to fetch'
                    ? 'Não foi possível contactar o servidor.'
                    : erro.message;

        } finally {

            botao.disabled = false;
            botao.textContent = 'Enviar instruções';

        }

    });

}


// CRIAR CONTA DE CLIENTE

const createAccount = document.getElementById('create-account');
const registerMessage = document.getElementById('register-message');

function fecharOutrosPopups() {
  loginModal.classList.remove('is-open');
  recoveryModal.classList.remove('is-open');
}

if (createAccount) {
  createAccount.addEventListener('click', event => {
    event.preventDefault();

    fecharOutrosPopups();
    registerModal.classList.add('is-open');
    document.body.classList.add('modal-open');
  });
}

// FECHAR POPUP DE REGISTO
function closeRegisterModal() {
  registerModal.classList.remove('is-open');

  if (
    !loginModal.classList.contains('is-open') &&
    !recoveryModal.classList.contains('is-open')
  ) {
    document.body.classList.remove('modal-open');
  }
}

if (closeRegister) {
  closeRegister.addEventListener('click', closeRegisterModal);
}

// VOLTAR AO LOGIN
if (backToLoginRegister) {
  backToLoginRegister.addEventListener('click', event => {
    event.preventDefault();

    registerModal.classList.remove('is-open');
    loginModal.classList.add('is-open');
    document.body.classList.add('modal-open');
  });
}

// ENVIAR REGISTO PARA A API
if (registerForm) {
  registerForm.addEventListener('submit', async event => {
    event.preventDefault();

    const nome = document.getElementById('register-nome').value.trim();
    const nome_entidade = document.getElementById('register-entidade').value.trim();
    const nif = document.getElementById('register-nif').value.trim();
    const telefone = document.getElementById('register-telefone').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmarPassword = document.getElementById('register-confirm-password').value;

    registerMessage.style.color = '#c0392b';

// VALIDAR NOME DO RESPONSÁVEL
    const formatoNome = /^[\p{L}\p{M}\s.'’-]+$/u;

    if (!formatoNome.test(nome)) {
    registerMessage.textContent =
        'O nome do responsável não pode conter números ou caracteres inválidos.';
    return;
    }

// VALIDAR NOME DA CLÍNICA
    if (!/^[\p{L}\p{M}\s.'’-]+$/u.test(nome_entidade.trim())) {
    registerMessage.textContent =
    'O nome da clínica ou entidade não pode conter números ou caracteres inválidos.';
    return;

    }

    if (password !== confirmarPassword) {
      registerMessage.textContent = 'As palavras-passe não coincidem.';
      return;
    }

    if (password.length < 8) {
      registerMessage.textContent = 'A palavra-passe deve ter pelo menos 8 caracteres.';
      return;
    }

    if (!/^\d{9}$/.test(nif)) {
      registerMessage.textContent = 'O NIF deve ter exatamente 9 algarismos.';
      return;
    }

    const botao = registerForm.querySelector('button[type="submit"]');
    botao.disabled = true;
    registerMessage.textContent = 'A criar a sua conta...';

    try {
      const resposta = await fetch(LOGIN_API_URL + '/auth/registar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nome,
          nome_entidade,
          nif,
          telefone,
          email,
          password
        })
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        const mensagem = dados.erro ||
          (dados.erros ? dados.erros.join(' ') : 'Não foi possível criar a conta.');

        throw new Error(mensagem);
      }

      registerMessage.style.color = '#27834a';
      registerMessage.textContent =
        'Conta criada com sucesso! Já pode iniciar sessão.';

      registerForm.reset();

    } catch (erro) {
      if (erro instanceof TypeError) {
        registerMessage.textContent =
          'Não foi possível contactar o servidor. Confirme que a API está a funcionar.';
      } else {
        registerMessage.textContent = erro.message;
      }
    } finally {
      botao.disabled = false;
    }
  });
}
