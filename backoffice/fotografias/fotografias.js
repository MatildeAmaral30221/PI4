
document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const componente = document.getElementById("componenteFotografias");

    if (!componente) {
        console.error("Componente de fotografias não encontrado.");
        return;
    }

    // INTEGRAÇÃO: o perfil vem da sessão (login). Se não houver sessão,
    // usa o valor escrito na página (data-perfil), como na demonstração.
    const sessao = typeof utilizadorAtual === "function" ? utilizadorAtual() : null;
    const perfil = sessao ? sessao.perfil : componente.dataset.perfil;

    // Trabalho a que as fotografias pertencem (pode mudar: ver abrirTrabalho no fim)
    let trabalhoId = componente.dataset.trabalhoId;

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

    const TIPOS_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"];

    let fotografiasSelecionadas = [];
    let fotografiasAdicionadas = [];

    /*
     * Regras (agora garantidas pela API):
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
     * Consulta as fotografias disponibilizadas pelo laboratório
     * e as que ele próprio enviou.
     *
     * Remover: quem enviou a fotografia ou o administrador.
     */

    if (perfil === "cliente") {
        opcoesVisibilidade.hidden = true;
    }

    if (perfil !== "administrador" && perfil !== "colaborador" &&
        perfil !== "cliente") {
        areaAdicionar.hidden = true;
        return;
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
                alert(`O ficheiro "${ficheiro.name}" não é JPG, PNG ou WEBP.`);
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

    // INTEGRAÇÃO: enviar cada fotografia para a API
    //   POST /trabalhos/:id/fotografias (form-data: ficheiro + visibilidade)
    //   A API guarda a imagem no Cloudinary e o link na base de dados.
    botaoAdicionar.addEventListener("click", async () => {
        if (fotografiasSelecionadas.length === 0 || !trabalhoId) return;

        botaoAdicionar.disabled = true;
        botaoAdicionar.textContent = "A enviar...";

        for (const ficheiro of fotografiasSelecionadas) {
            const dados = new FormData();
            dados.append("ficheiro", ficheiro);
            if (perfil !== "cliente") {
                dados.append("visibilidade", seletorVisibilidade.value);
            }

            try {
                await pedidoApi("POST", `/trabalhos/${trabalhoId}/fotografias`, dados);
            } catch (erro) {
                alert(`Não foi possível enviar "${ficheiro.name}": ${erro.message}`);
            }
        }

        fotografiasSelecionadas = [];
        botaoAdicionar.textContent = "Adicionar fotografias";

        atualizarPreVisualizacao();
        atualizarBotao();
        await carregarFotografias();
    });

    // INTEGRAÇÃO: ir buscar as fotografias do trabalho à API
    //   GET /trabalhos/:id/fotografias (a API já filtra o que o cliente pode ver)
    async function carregarFotografias() {
        if (!trabalhoId) {
            fotografiasAdicionadas = [];
            atualizarGaleria();
            return;
        }

        try {
            const lista = await pedidoApi("GET", `/trabalhos/${trabalhoId}/fotografias`);

            fotografiasAdicionadas = lista.map(foto => ({
                id: foto.id_fotografia,
                nome: foto.descricao || `Fotografia de ${foto.autor || "utilizador"}`,
                url: foto.caminho_ficheiro,
                visibilidade: foto.visibilidade,
                autor: foto.autor,
                idUtilizador: foto.id_utilizador,
                data: new Date(foto.data_upload)
            }));
        } catch (erro) {
            fotografiasAdicionadas = [];
            console.error(erro);
        }

        atualizarGaleria();
    }

    function atualizarGaleria() {
        galeria.innerHTML = "";

        // A API já só devolve as fotografias que este perfil pode ver
        const fotografiasVisiveis = fotografiasAdicionadas;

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

            // Quem enviou e quando
            const detalhe = document.createElement("small");
            detalhe.className = "texto-secundario";
            detalhe.textContent = `${fotografia.autor || ""} · ${fotografia.data.toLocaleDateString("pt-PT")}`;

            informacao.append(nome, etiqueta, detalhe);

            // Pode remover: o administrador ou quem enviou a fotografia
            const podeRemover = perfil === "administrador" ||
                (sessao && fotografia.idUtilizador === sessao.id_utilizador);

            if (podeRemover) {
                const remover = document.createElement("button");
                remover.type = "button";
                remover.className = "botao-remover";
                remover.textContent = "Remover fotografia";

                // INTEGRAÇÃO: DELETE /trabalhos/:id/fotografias/:idFotografia
                remover.addEventListener("click", async () => {
                    if (!confirm("Tens a certeza de que pretendes remover esta fotografia?")) {
                        return;
                    }

                    try {
                        await pedidoApi("DELETE", `/trabalhos/${trabalhoId}/fotografias/${fotografia.id}`);
                        await carregarFotografias();
                    } catch (erro) {
                        alert(erro.message);
                    }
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

    // INTEGRAÇÃO: a página que usa o componente pode mudar de trabalho
    //   Ex.: Fotografias.abrirTrabalho(4)
    window.Fotografias = {
        abrirTrabalho(id) {
            trabalhoId = id;
            fotografiasSelecionadas = [];
            atualizarPreVisualizacao();
            atualizarBotao();
            carregarFotografias();
        }
    };

    // Se a página já indicar um trabalho (número), carrega logo as fotografias
    if (/^\d+$/.test(String(trabalhoId || ""))) {
        carregarFotografias();
    } else {
        trabalhoId = null;
        atualizarGaleria();
    }
});
