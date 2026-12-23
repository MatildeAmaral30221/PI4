
document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const componente = document.getElementById("componenteFotografias");

    if (!componente) {
        console.error("Componente de fotografias não encontrado.");
        return;
    }

    const perfil = componente.dataset.perfil;
    const trabalhoId = componente.dataset.trabalhoId;

    const perfisValidos = ["administrador", "colaborador", "cliente"];

    if (!perfisValidos.includes(perfil)) {
        console.error("Perfil de utilizador inválido.");
        return;
    }

    const inputFotografias = document.getElementById("inputFotografias");
    const preVisualizacao = document.getElementById("preVisualizacao");
    const botaoAdicionar = document.getElementById("botaoAdicionar");
    const areaAdicionar = document.getElementById("areaAdicionar");
    const opcoesVisibilidade = document.getElementById("opcoesVisibilidade");
    const seletorVisibilidade = document.getElementById("visibilidadeFotografia");
    const galeria = document.getElementById("galeriaFotografias");
    const contador = document.getElementById("contadorFotografias");

    const MAX_TAMANHO = 10 * 1024 * 1024;
    const MAX_FOTOGRAFIAS = 10;

    const TIPOS_PERMITIDOS = ["image/jpeg", "image/png"];

    let fotografiasSelecionadas = [];
    let fotografiasAdicionadas = [];

    /*
     * Regras de demonstração:
     *
     * Administrador:
     * Adiciona, consulta e remove fotografias.
     * Define a visibilidade.
     *
     * Colaborador:
     * Adiciona e consulta fotografias.
     * Define a visibilidade.
     *
     * Cliente:
     * Envia fotografias para o laboratório.
     * As fotografias ficam pendentes de disponibilização.
     * Só consulta fotografias disponibilizadas pelo laboratório.
     *
     * As permissões definitivas serão verificadas pela API.
     */

    if (perfil === "cliente") {
        opcoesVisibilidade.hidden = true;
    }

    if (perfil !== "administrador" && perfil !== "colaborador" &&
        perfil !== "cliente") {
        areaAdicionar.hidden = true;
        return;
    }

    function criarId() {
        return Date.now() + Math.random().toString(16).slice(2);
    }

    function atualizarBotao() {
        botaoAdicionar.disabled = fotografiasSelecionadas.length === 0;
    }

    function libertarPreVisualizacoes() {
        preVisualizacao.querySelectorAll("img").forEach(imagem => {
            if (imagem.dataset.url) {
                URL.revokeObjectURL(imagem.dataset.url);
            }
        });
    }

    function atualizarPreVisualizacao() {
        libertarPreVisualizacoes();
        preVisualizacao.innerHTML = "";

        fotografiasSelecionadas.forEach((ficheiro, indice) => {
            const url = URL.createObjectURL(ficheiro);

            const elemento = document.createElement("div");
            elemento.className = "pre-foto";

            const imagem = document.createElement("img");
            imagem.src = url;
            imagem.dataset.url = url;
            imagem.alt = ficheiro.name;

            const nome = document.createElement("p");
            nome.textContent = ficheiro.name;
            nome.title = ficheiro.name;

            const remover = document.createElement("button");
            remover.type = "button";
            remover.className = "remover-pre-foto";
            remover.textContent = "×";
            remover.setAttribute("aria-label", "Remover fotografia selecionada");

            remover.addEventListener("click", () => {
                fotografiasSelecionadas.splice(indice, 1);
                atualizarPreVisualizacao();
                atualizarBotao();
            });

            elemento.append(imagem, nome, remover);
            preVisualizacao.appendChild(elemento);
        });
    }

    inputFotografias.addEventListener("change", () => {
        const ficheiros = Array.from(inputFotografias.files);
        const espacoDisponivel = MAX_FOTOGRAFIAS - fotografiasSelecionadas.length;

        if (ficheiros.length > espacoDisponivel) {
            alert(`Podes selecionar no máximo ${MAX_FOTOGRAFIAS} fotografias de cada vez.`);
        }

        const selecionados = ficheiros.slice(0, espacoDisponivel);

        selecionados.forEach(ficheiro => {
            if (!TIPOS_PERMITIDOS.includes(ficheiro.type)) {
                alert(`O ficheiro "${ficheiro.name}" não é JPG ou PNG.`);
                return;
            }

            if (ficheiro.size > MAX_TAMANHO) {
                alert(`O ficheiro "${ficheiro.name}" ultrapassa os 10 MB.`);
                return;
            }

            fotografiasSelecionadas.push(ficheiro);
        });

        atualizarPreVisualizacao();
        atualizarBotao();

        inputFotografias.value = "";
    });

    botaoAdicionar.addEventListener("click", () => {
        if (fotografiasSelecionadas.length === 0) return;

        const visibilidade = perfil === "cliente"
            ? "pendente"
            : seletorVisibilidade.value;

        fotografiasSelecionadas.forEach(ficheiro => {
            fotografiasAdicionadas.push({
                id: criarId(),
                ficheiro,
                nome: ficheiro.name,
                url: URL.createObjectURL(ficheiro),
                visibilidade,
                trabalhoId,
                data: new Date()
            });
        });

        fotografiasSelecionadas = [];

        atualizarPreVisualizacao();
        atualizarBotao();
        atualizarGaleria();
    });

    function atualizarGaleria() {
        galeria.innerHTML = "";

        const fotografiasVisiveis = fotografiasAdicionadas.filter(fotografia => {
            if (perfil === "cliente") {
                return fotografia.visibilidade === "cliente";
            }

            return true;
        });

        contador.textContent = fotografiasVisiveis.length === 1
            ? "1 fotografia"
            : `${fotografiasVisiveis.length} fotografias`;

        if (fotografiasVisiveis.length === 0) {
            const mensagem = document.createElement("div");
            mensagem.className = "estado-vazio";
            mensagem.textContent =
                "Ainda não existem fotografias disponíveis para este trabalho.";

            galeria.appendChild(mensagem);
            return;
        }

        fotografiasVisiveis.forEach(fotografia => {
            const cartao = document.createElement("article");
            cartao.className = "fotografia";

            const imagem = document.createElement("img");
            imagem.className = "fotografia-imagem";
            imagem.src = fotografia.url;
            imagem.alt = fotografia.nome;

            imagem.addEventListener("click", () => {
                abrirVisualizador(fotografia.url, fotografia.nome);
            });

            const informacao = document.createElement("div");
            informacao.className = "fotografia-info";

            const nome = document.createElement("p");
            nome.className = "fotografia-nome";
            nome.textContent = fotografia.nome;

            const etiqueta = document.createElement("span");
            etiqueta.className = "etiqueta-visibilidade";

            if (fotografia.visibilidade === "cliente") {
                etiqueta.classList.add("etiqueta-cliente");
                etiqueta.textContent = "Disponível ao cliente";
            } else if (fotografia.visibilidade === "interna") {
                etiqueta.classList.add("etiqueta-interna");
                etiqueta.textContent = "Informação interna";
            } else {
                etiqueta.classList.add("etiqueta-interna");
                etiqueta.textContent = "A aguardar validação";
            }

            informacao.append(nome, etiqueta);

            if (perfil === "administrador") {
                const remover = document.createElement("button");
                remover.type = "button";
                remover.className = "botao-remover";
                remover.textContent = "Remover fotografia";

                remover.addEventListener("click", () => {
                    if (!confirm("Tens a certeza de que pretendes remover esta fotografia?")) {
                        return;
                    }

                    URL.revokeObjectURL(fotografia.url);

                    fotografiasAdicionadas = fotografiasAdicionadas.filter(
                        item => item.id !== fotografia.id
                    );

                    atualizarGaleria();
                });

                informacao.appendChild(remover);
            }

            cartao.append(imagem, informacao);
            galeria.appendChild(cartao);
        });
    }

    /*
     * Visualização ampliada.
     */

    const visualizador = document.createElement("div");
    visualizador.className = "visualizador";

    const fecharVisualizador = document.createElement("button");
    fecharVisualizador.type = "button";
    fecharVisualizador.className = "fechar-visualizador";
    fecharVisualizador.textContent = "×";
    fecharVisualizador.setAttribute("aria-label", "Fechar fotografia");

    const imagemAmpliada = document.createElement("img");

    visualizador.append(fecharVisualizador, imagemAmpliada);
    document.body.appendChild(visualizador);

    function abrirVisualizador(url, nome) {
        imagemAmpliada.src = url;
        imagemAmpliada.alt = nome;
        visualizador.classList.add("aberto");
    }

    function fechar() {
        visualizador.classList.remove("aberto");
        imagemAmpliada.src = "";
    }

    fecharVisualizador.addEventListener("click", fechar);

    visualizador.addEventListener("click", evento => {
        if (evento.target === visualizador) fechar();
    });

    document.addEventListener("keydown", evento => {
        if (evento.key === "Escape") fechar();
    });

    atualizarGaleria();
});
