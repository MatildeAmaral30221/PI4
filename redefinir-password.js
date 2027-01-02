// =====================================
// 1. CONFIGURAÇÕES
// =====================================

const API_URL = 'http://localhost:3000';

const formulario = document.getElementById('reset-form');
const novaPassword = document.getElementById('new-password');
const confirmarPassword = document.getElementById('confirm-password');
const mensagem = document.getElementById('reset-message');
const botao = document.getElementById('submit-reset');


// =====================================
// 2. OBTER TOKEN DE RECUPERAÇÃO
// =====================================

const parametros = new URLSearchParams(
    window.location.hash.substring(1)
);

const token = parametros.get('token');

// Retirar o token do endereço visível
window.history.replaceState(
    null,
    '',
    window.location.pathname
);


// =====================================
// 3. APRESENTAR MENSAGENS
// =====================================

function mostrarMensagem(texto, tipo) {

    mensagem.textContent = texto;
    mensagem.className = `reset-message ${tipo}`;
    mensagem.hidden = false;

}

function esconderMensagem() {

    mensagem.hidden = true;
    mensagem.textContent = '';

}


// =====================================
// 4. VALIDAR FORMATO DO TOKEN
// =====================================

const tokenValido = typeof token === 'string'
    && /^[a-f0-9]{64}$/.test(token);

if (!tokenValido) {

    mostrarMensagem(
        'O link de recuperação é inválido. Solicite um novo link.',
        'erro'
    );

    novaPassword.disabled = true;
    confirmarPassword.disabled = true;
    botao.disabled = true;

} else {

    botao.disabled = false;

}


// =====================================
// 5. MOSTRAR OU OCULTAR PALAVRA-PASSE
// =====================================

document.querySelectorAll('.toggle-password')
    .forEach(botaoPassword => {

        botaoPassword.addEventListener('click', () => {

            const campo = document.getElementById(
                botaoPassword.dataset.target
            );

            const mostrar = campo.type === 'password';

            campo.type = mostrar ? 'text' : 'password';

            botaoPassword.setAttribute(
                'aria-label',
                mostrar
                    ? 'Ocultar palavra-passe'
                    : 'Mostrar palavra-passe'
            );

        });

    });


// =====================================
// 6. REDEFINIR PALAVRA-PASSE
// =====================================

let pedidoEmCurso = false;
let concluido = false;

formulario.addEventListener('submit', async (evento) => {

    evento.preventDefault();

    if (!tokenValido || pedidoEmCurso || concluido) {
        return;
    }

    esconderMensagem();

    const password = novaPassword.value;
    const confirmacao = confirmarPassword.value;

    // Validar comprimento
    if (password.length < 8) {

        mostrarMensagem(
            'A palavra-passe deve ter pelo menos 8 caracteres.',
            'erro'
        );

        return;

    }

    // Respeitar o limite do bcrypt
    if (new TextEncoder().encode(password).length > 72) {

        mostrarMensagem(
            'A palavra-passe é demasiado longa.',
            'erro'
        );

        return;

    }

    // Confirmar palavras-passe
    if (password !== confirmacao) {

        mostrarMensagem(
            'As palavras-passe não coincidem.',
            'erro'
        );

        return;

    }

    pedidoEmCurso = true;
    botao.disabled = true;
    botao.textContent = 'A guardar...';

    try {

        const resposta = await fetch(
            `${API_URL}/auth/redefinir-password`,
            {
                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({
                    token,
                    password
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {

            throw new Error(
                dados.erro ||
                'Não foi possível redefinir a palavra-passe.'
            );

        }

        // Recuperação concluída
        concluido = true;

        formulario.reset();

        novaPassword.disabled = true;
        confirmarPassword.disabled = true;

        mostrarMensagem(
            'Palavra-passe redefinida com sucesso! Já pode iniciar sessão com a nova palavra-passe.',
            'sucesso'
        );

        botao.textContent = 'Palavra-passe atualizada';

        // Terminar a sessão guardada neste navegador
        localStorage.removeItem('token');
        localStorage.removeItem('utilizador');

        // Voltar à página inicial
        setTimeout(() => {

            window.location.replace('index.html');

        }, 4000);

    } catch (erro) {

        mostrarMensagem(
            erro.message === 'Failed to fetch'
                ? 'Não foi possível contactar o servidor.'
                : erro.message,
            'erro'
        );

    } finally {

        pedidoEmCurso = false;

        if (!concluido) {

            botao.disabled = false;
            botao.textContent = 'Guardar nova palavra-passe';

        }

    }

});