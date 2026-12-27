
(function () {
    "use strict";

    const DENTES_SUPERIORES = [
        18, 17, 16, 15, 14, 13, 12, 11,
        21, 22, 23, 24, 25, 26, 27, 28
    ];

    const DENTES_INFERIORES = [
        48, 47, 46, 45, 44, 43, 42, 41,
        31, 32, 33, 34, 35, 36, 37, 38
    ];

    const TODOS_OS_DENTES = [
        ...DENTES_SUPERIORES,
        ...DENTES_INFERIORES
    ];

    function validarDentes(lista) {
        if (!Array.isArray(lista)) return [];

        return [...new Set(
            lista
                .map(Number)
                .filter(numero => TODOS_OS_DENTES.includes(numero))
        )];
    }

    function criarDesenhoDente() {
        return `
            <svg class="odonto-svg"
                 viewBox="0 0 42 48"
                 aria-hidden="true"
                 focusable="false">

                <path
                    class="odonto-forma-dente"
                    d="
                        M21 9
                        C17 6 12 5 9 8
                        C5 11 6 17 9 21
                        C11 24 12 27 13 32
                        L15 41
                        C15.5 44 18 44 19 41
                        L21 32
                        L23 41
                        C24 44 26.5 44 27 41
                        L29 32
                        C30 27 31 24 33 21
                        C36 17 37 11 33 8
                        C30 5 25 6 21 9
                        Z
                    "
                    stroke-linecap="round"
                    stroke-linejoin="round"
                />
            </svg>
        `;
    }

    function criarDente(numero, selecionados, modo) {
        const botao = document.createElement("button");

        botao.type = "button";
        botao.className = "odonto-dente";
        botao.dataset.dente = numero;

        botao.setAttribute(
            "aria-label",
            `Dente ${numero}${selecionados.has(numero) ? ", selecionado" : ""}`
        );

        botao.setAttribute(
            "aria-pressed",
            String(selecionados.has(numero))
        );

        botao.disabled = modo === "consulta";

        botao.innerHTML = `
            <span class="odonto-desenho">
                ${criarDesenhoDente()}
            </span>
            <span class="odonto-numero">${numero}</span>
        `;

        if (selecionados.has(numero)) {
            botao.classList.add("selecionado");
        }

        return botao;
    }

    function renderizar(alvo, opcoes = {}) {
        const container = typeof alvo === "string"
            ? document.querySelector(alvo)
            : alvo;

        if (!container) {
            console.error("Não foi encontrado o elemento do odontograma.");
            return null;
        }

        let modo = opcoes.modo === "consulta"
            ? "consulta"
            : "selecao";

        let selecionados = new Set(
            validarDentes(opcoes.dentesSelecionados)
        );

        container.innerHTML = "";

        const componente = document.createElement("section");
        componente.className = "odonto-componente";
        componente.setAttribute("aria-label", "Odontograma dentário");

        componente.innerHTML = `
            <div class="odonto-legenda">
                <span>
                    <i class="odonto-indicador normal"></i>
                    Não selecionado
                </span>

                <span>
                    <i class="odonto-indicador escolhido"></i>
                    Selecionado
                </span>
            </div>

            <div class="odonto-titulo">Arcada superior</div>

            <div class="odonto-arcada odonto-superior"
                 aria-label="Dentes da arcada superior">
            </div>

            <div class="odonto-linha-media">
                <span></span>
                <small>Linha média</small>
                <span></span>
            </div>

            <div class="odonto-arcada odonto-inferior"
                 aria-label="Dentes da arcada inferior">
            </div>

            <div class="odonto-titulo odonto-titulo-inferior">
                Arcada inferior
            </div>

            <p class="odonto-instrucao"></p>

            <div class="odonto-resumo" aria-live="polite"></div>
        `;

        container.appendChild(componente);

        const arcadaSuperior =
            componente.querySelector(".odonto-superior");

        const arcadaInferior =
            componente.querySelector(".odonto-inferior");

        const instrucao =
            componente.querySelector(".odonto-instrucao");

        const resumo =
            componente.querySelector(".odonto-resumo");

        function obterDentes() {
            return TODOS_OS_DENTES.filter(numero =>
                selecionados.has(numero)
            );
        }

        function atualizarVisual() {
            componente.querySelectorAll(".odonto-dente").forEach(botao => {
                const numero = Number(botao.dataset.dente);
                const ativo = selecionados.has(numero);

                botao.classList.toggle("selecionado", ativo);

                botao.setAttribute("aria-pressed", String(ativo));

                botao.setAttribute(
                    "aria-label",
                    `Dente ${numero}${ativo ? ", selecionado" : ""}`
                );
            });

            instrucao.textContent = modo === "selecao"
                ? "Seleciona os dentes relacionados com este trabalho."
                : "Consulta dos dentes associados a este trabalho.";

            const dentes = obterDentes();

            if (dentes.length === 0) {
                resumo.textContent = "Nenhum dente selecionado.";
            } else {
                resumo.textContent =
                    `${dentes.length} ${dentes.length === 1 ? "dente selecionado" : "dentes selecionados"}: ${dentes.join(", ")}`;
            }
        }

        function notificarAlteracao() {
            if (typeof opcoes.aoAlterar === "function") {
                opcoes.aoAlterar(obterDentes());
            }
        }

        function selecionarDente(numero) {
            if (modo !== "selecao") return;

            if (selecionados.has(numero)) {
                selecionados.delete(numero);
            } else {
                selecionados.add(numero);
            }

            atualizarVisual();
            notificarAlteracao();
        }

        function adicionarArcada(elemento, numeros) {
            numeros.forEach(numero => {
                const botao = criarDente(numero, selecionados, modo);

                botao.addEventListener("click", () => {
                    selecionarDente(numero);
                });

                elemento.appendChild(botao);
            });
        }

        adicionarArcada(arcadaSuperior, DENTES_SUPERIORES);
        adicionarArcada(arcadaInferior, DENTES_INFERIORES);

        atualizarVisual();

        return {
            obterDentes,

            obterModo: () => modo,

            definirDentes: (novosDentes) => {
                selecionados = new Set(validarDentes(novosDentes));
                atualizarVisual();
                notificarAlteracao();
            },

            definirModo: (novoModo) => {
                if (!["selecao", "consulta"].includes(novoModo)) {
                    return;
                }

                modo = novoModo;

                componente.querySelectorAll(".odonto-dente").forEach(botao => {
                    botao.disabled = modo === "consulta";
                });

                atualizarVisual();
            },

            limpar: () => {
                if (modo !== "selecao") return;

                selecionados.clear();
                atualizarVisual();
                notificarAlteracao();
            }
        };
    }

    window.Odontograma = {
        renderizar,
        validarDentes,
        obterTodosOsDentes: () => [...TODOS_OS_DENTES]
    };
})();
