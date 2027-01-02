// =====================================================================
// ÁREA DO CLIENTE — funções comuns (integração)
// Usado por todas as páginas do cliente:
//   - número de notificações por ler no menu e no sininho
//   - ligações do menu (Mensagens, Notificações, Perfil)
//   - "Atividade" do dashboard com as últimas notificações
// Está tudo dentro de "AreaCliente" para não chocar com os nomes
// já usados nos ficheiros da colega (API_URL, token...).
// =====================================================================

(function () {
    'use strict';

    const ENDERECO_API = 'http://localhost:3000';

    // Pedido à API com o token da sessão
    async function pedido(metodo, rota, corpo) {
        const opcoes = {
            method: metodo,
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        };
        if (corpo !== undefined) {
            opcoes.headers['Content-Type'] = 'application/json';
            opcoes.body = JSON.stringify(corpo);
        }

        let resposta;
        try {
            resposta = await fetch(ENDERECO_API + rota, opcoes);
        } catch {
            throw new Error('Não foi possível contactar a API. Confirme que está a correr (npm start).');
        }

        const dados = await resposta.json().catch(() => ({}));

        // 401 = sessão expirada → volta ao site
        if (resposta.status === 401) {
            terminarSessao();
            throw new Error('Sessão expirada');
        }
        if (!resposta.ok) {
            throw new Error(dados.erro || `Erro ${resposta.status}`);
        }
        return dados;
    }

    function terminarSessao() {
        localStorage.removeItem('token');
        localStorage.removeItem('utilizador');
        window.location.replace('../../index.html');
    }

    function escapar(texto) {
        return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[c]);
    }

    function dataHora(valor) {
        return valor
            ? new Date(valor).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })
            : '—';
    }

    // Ligações do menu que estavam por fazer (href="#")
    function ligarMenu() {
        const destinos = {
            'Dashboard': 'dashboard.html',
            'Mensagens': 'mensagens.html',
            'Notificações': 'notificacoes.html',
            'Perfil': 'perfil.html'
        };
        document.querySelectorAll('.sidebar-menu .menu-item').forEach((ligacao) => {
            const texto = ligacao.textContent.replace(/\d+/g, '').trim();
            if (destinos[texto] && ligacao.getAttribute('href') === '#') {
                ligacao.setAttribute('href', destinos[texto]);
            }
        });

        // Sininho do topo → página das notificações
        const sino = document.querySelector('.notification-button');
        if (sino) sino.addEventListener('click', () => {
            window.location.href = 'notificacoes.html';
        });

        // "Ver todos" do dashboard → lista de trabalhos
        document.querySelectorAll('a.view-all[href="#"]').forEach((a) => {
            a.setAttribute('href', 'trabalhos.html');
        });
    }

    // Número de notificações por ler (GET /notificacoes/contagem)
    async function atualizarContador() {
        try {
            const dados = await pedido('GET', '/notificacoes/contagem');
            const total = Number(dados.por_ler ?? dados.total ?? dados.contagem ?? 0);
            document.querySelectorAll('.notification-count').forEach((el) => {
                el.textContent = total;
                el.hidden = total === 0;
            });
        } catch (erro) {
            console.error(erro);
        }
    }

    // "Atividade" do dashboard: últimas notificações
    async function preencherAtividade() {
        const lista = document.getElementById('activity-list');
        if (!lista) return;
        try {
            const notificacoes = await pedido('GET', '/notificacoes?limite=5');
            if (!notificacoes.length) return;
            lista.innerHTML = notificacoes.map((n) => `
                <a class="activity-item" href="${n.id_trabalho ? `detalhes-trabalho.html?id=${n.id_trabalho}` : 'notificacoes.html'}">
                    <div class="activity-icon"><i data-lucide="bell"></i></div>
                    <div class="activity-text">
                        <strong>${escapar(n.mensagem)}</strong>
                        <p>${dataHora(n.data_criacao)}</p>
                    </div>
                </a>`).join('');
            if (window.lucide) window.lucide.createIcons();
        } catch (erro) {
            console.error(erro);
        }
    }

    window.AreaCliente = { pedido, terminarSessao, escapar, dataHora, atualizarContador };

    document.addEventListener('DOMContentLoaded', () => {
        if (!localStorage.getItem('token')) return;
        ligarMenu();
        atualizarContador();
        preencherAtividade();
    });
})();
