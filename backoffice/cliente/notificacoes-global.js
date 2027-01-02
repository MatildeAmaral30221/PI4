// =====================================
// CONTADOR GLOBAL DE NOTIFICAÇÕES
// =====================================

(function () {

    const API_URL = 'http://localhost:3000';

    async function atualizarNotificacoesGlobais() {

        const token = localStorage.getItem('token');

        if (!token) return;

        try {

            const resposta = await fetch(
                `${API_URL}/notificacoes/contagem`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!resposta.ok) return;

            const dados = await resposta.json();

            const total = Number(dados.por_ler) || 0;

            // Contador do menu lateral

            const contadorMenu = document.getElementById(
                'notification-count'
            );

            // Contador do sino superior

            const contadorSino = document.getElementById(
                'header-notification-count'
            );

            [contadorMenu, contadorSino].forEach(contador => {

                if (!contador) return;

                contador.textContent = total > 99
                    ? '99+'
                    : total;

                contador.hidden = total === 0;

            });

        } catch (erro) {

            console.error(
                'Erro ao atualizar notificações:',
                erro
            );
        }
    }

    // Atualizar ao abrir a página

    atualizarNotificacoesGlobais();

    // Atualizar automaticamente a cada 15 segundos

    setInterval(atualizarNotificacoesGlobais, 15000);

    // Atualizar ao regressar à janela

    window.addEventListener(
        'focus',
        atualizarNotificacoesGlobais
    );

})();