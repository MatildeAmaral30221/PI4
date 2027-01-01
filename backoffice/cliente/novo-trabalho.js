// =====================================
// 1. CONFIGURAÇÕES DA API
// =====================================

const API_URL = 'http://localhost:3000';
const token = localStorage.getItem('token');


// =====================================
// 2. TERMINAR SESSÃO
// =====================================

function terminarSessao() {

    localStorage.removeItem('token');
    localStorage.removeItem('utilizador');

    window.location.replace('../../index.html');

}

document.getElementById('logout')
    .addEventListener('click', terminarSessao);


// =====================================
// 3. VERIFICAR SESSÃO DO CLIENTE
// =====================================

async function verificarSessao() {

    if (!token) {
        terminarSessao();
        return;
    }

    try {

        const resposta = await fetch(`${API_URL}/auth/me`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (resposta.status === 401 || resposta.status === 403) {
            terminarSessao();
            return;
        }

        if (!resposta.ok) {
            throw new Error('Não foi possível verificar a sessão.');
        }

        const dados = await resposta.json();

        const utilizador = dados.utilizador || dados;

        if (utilizador.perfil !== 'cliente') {
            terminarSessao();
            return;
        }

        apresentarCliente(utilizador);
        inicializarOdontograma();
        await carregarOpcoesFormulario();

    } catch (erro) {

        console.error('Erro de autenticação:', erro);

        alert('Não foi possível verificar a sessão. Confirme que a API está a funcionar.');

        window.location.replace('../../index.html');

    }

}


// =====================================
// 4. APRESENTAR NOME DO CLIENTE
// =====================================

function apresentarCliente(utilizador) {

    const nome = utilizador.nome || 'Cliente';

    document.getElementById('client-name').textContent = nome;

    const iniciais = nome.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(palavra => palavra.charAt(0))
        .join('')
        .toUpperCase();

    document.getElementById('user-avatar').textContent =
        iniciais;

}


// =====================================
// 5. INICIALIZAR ODONTOGRAMA
// =====================================

let odontograma = null;
let dentesSelecionados = [];

function inicializarOdontograma() {

    odontograma = Odontograma.renderizar(
        document.getElementById('odontograma'),
        {
            modo: 'selecao',

            dentesSelecionados: [],

            aoAlterar: function (dentes) {

                dentesSelecionados = dentes;

                console.log(
                    'Dentes selecionados:',
                    dentesSelecionados
                );

            }
        }
    );

}

document.getElementById('limpar-odontograma')
    .addEventListener('click', () => {

        if (odontograma) {

            odontograma.limpar();

            dentesSelecionados = odontograma.obterDentes();

        }

    });


// =====================================
// 6. NATUREZA DO TRABALHO
// =====================================

const natureza = document.getElementById('natureza');

const campoMaterialFisico =
    document.getElementById('campo-material-fisico');

const campoSTL =
    document.getElementById('campo-stl');

function atualizarNatureza() {

    const valor = natureza.value;

    campoMaterialFisico.hidden = valor !== 'fisico';

    campoSTL.hidden = valor !== 'digital';

    if (valor !== 'fisico') {

        document.getElementById('material-enviar').value = '';

    }

    if (valor !== 'digital') {

        document.getElementById('ficheiros-stl').value = '';

        document.getElementById('lista-stl').replaceChildren();

    }

}

natureza.addEventListener('change', atualizarNatureza);


// =====================================
// 7. APRESENTAR FICHEIROS SELECIONADOS
// =====================================

function apresentarFicheiros(input, lista) {

    lista.replaceChildren();

    Array.from(input.files).forEach(ficheiro => {

        const elemento = document.createElement('div');

        elemento.className = 'file-item';

        const icone = document.createElement('i');

        icone.setAttribute('data-lucide', 'file');

        const nome = document.createElement('span');

        nome.textContent = ficheiro.name;

        elemento.appendChild(icone);
        elemento.appendChild(nome);

        lista.appendChild(elemento);

    });

    if (window.lucide) {
        lucide.createIcons();
    }

}


// =====================================
// 8. SELECIONAR FOTOGRAFIAS
// =====================================

const fotografias =
    document.getElementById('fotografias');

const listaFotografias =
    document.getElementById('lista-fotografias');

fotografias.addEventListener('change', () => {

    apresentarFicheiros(fotografias, listaFotografias);

});


// =====================================
// 9. SELECIONAR FICHEIROS STL
// =====================================

const ficheirosSTL =
    document.getElementById('ficheiros-stl');

const listaSTL =
    document.getElementById('lista-stl');

ficheirosSTL.addEventListener('change', () => {

    apresentarFicheiros(ficheirosSTL, listaSTL);

});


    // =====================================
// ADICIONAR NOVO MÉDICO
// =====================================

const painelMedico = document.getElementById('novo-medico');

const botaoAdicionarMedico =
    document.getElementById('adicionar-medico');

const botaoCancelarMedico =
    document.getElementById('cancelar-medico');

const botaoGuardarMedico =
    document.getElementById('guardar-medico');

const nomeMedico =
    document.getElementById('medico-nome');

const emailMedico =
    document.getElementById('medico-email');

const telefoneMedico =
    document.getElementById('medico-telefone');

const mensagemMedico =
    document.getElementById('medico-message');


// =====================================
// ABRIR FORMULÁRIO DO MÉDICO
// =====================================

botaoAdicionarMedico.addEventListener('click', () => {

    painelMedico.hidden = false;

    mensagemMedico.hidden = true;

    nomeMedico.focus();

});


// =====================================
// FECHAR E LIMPAR FORMULÁRIO
// =====================================

function fecharFormularioMedico() {

    painelMedico.hidden = true;

    nomeMedico.value = '';
    emailMedico.value = '';
    telefoneMedico.value = '';

    mensagemMedico.hidden = true;

}

botaoCancelarMedico.addEventListener(
    'click',
    fecharFormularioMedico
);


// =====================================
// APRESENTAR MENSAGENS
// =====================================

function mostrarMensagemMedico(texto, tipo) {

    mensagemMedico.textContent = texto;
    mensagemMedico.className = tipo;
    mensagemMedico.hidden = false;

}


// =====================================
// GUARDAR MÉDICO NA BASE DE DADOS
// =====================================

botaoGuardarMedico.addEventListener('click', async () => {

    const nome = nomeMedico.value.trim();
    const email = emailMedico.value.trim();
    const telefone = telefoneMedico.value.trim();

    if (!nome) {

        mostrarMensagemMedico(
            'Indique o nome do médico.',
            'erro'
        );

        nomeMedico.focus();

        return;

    }

    if (email && !emailMedico.checkValidity()) {

        mostrarMensagemMedico(
            'Indique um email válido.',
            'erro'
        );

        emailMedico.focus();

        return;

    }

    botaoGuardarMedico.disabled = true;
    botaoCancelarMedico.disabled = true;
    botaoGuardarMedico.textContent = 'A guardar...';

    try {

        const resposta = await fetch(`${API_URL}/medicos`, {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },

            body: JSON.stringify({
                nome,
                email: email || null,
                telefone: telefone || null
            })

        });

        if (resposta.status === 401) {

            terminarSessao();
            return;

        }

        const dados = await resposta.json();

        if (!resposta.ok) {

            throw new Error(
                dados.erro || 'Não foi possível guardar o médico.'
            );

        }

        // Adicionar o médico criado à lista

        const select = document.getElementById('medico');

        if (select.options.length === 1 &&
            select.options[0].value === '') {

            select.options[0].textContent = 'Selecionar médico';

        }

        select.appendChild(
            new Option(dados.nome, dados.id_medico)
        );

        // Selecionar automaticamente o novo médico

        select.value = String(dados.id_medico);

        fecharFormularioMedico();

    } catch (erro) {

        mostrarMensagemMedico(
            erro.message,
            'erro'
        );

    } finally {

        botaoGuardarMedico.disabled = false;
        botaoCancelarMedico.disabled = false;
        botaoGuardarMedico.textContent = 'Guardar médico';

    }

});

// =====================================
// CARREGAR DADOS DA API
// =====================================

async function obterDados(rota) {

    const resposta = await fetch(`${API_URL}${rota}`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });

    if (resposta.status === 401) {
        terminarSessao();
        throw new Error('Sessão expirada.');
    }

    if (!resposta.ok) {
        throw new Error(`Não foi possível carregar ${rota}.`);
    }

    return await resposta.json();

}


// =====================================
// CARREGAR MÉDICOS
// =====================================

async function carregarMedicos() {

    const medicos = await obterDados('/medicos');

    const select = document.getElementById('medico');

    select.replaceChildren();

    const opcaoInicial = new Option(
        medicos.length
            ? 'Selecionar médico'
            : 'Não existem médicos associados',
        ''
    );

    select.appendChild(opcaoInicial);

    medicos.forEach(medico => {

        const opcao = new Option(
            medico.nome,
            medico.id_medico
        );

        select.appendChild(opcao);

    });

}


// =====================================
// CARREGAR TIPOS DE TRABALHO
// =====================================

async function carregarTiposTrabalho() {

    const tipos = await obterDados('/tipos-trabalho');

    const select = document.getElementById('tipo-trabalho');

    select.replaceChildren();

    select.appendChild(
        new Option(
            tipos.length
                ? 'Selecionar tipo de trabalho'
                : 'Não existem tipos de trabalho disponíveis',
            ''
        )
    );

    tipos.forEach(tipo => {

        const opcao = new Option(
            tipo.nome,
            tipo.id_tipo_trabalho
        );

        select.appendChild(opcao);

    });

}


// =====================================
// CARREGAR MATERIAIS
// =====================================

async function carregarMateriais() {

    const materiais = await obterDados('/materiais');

    const lista = document.getElementById('materiais');

    lista.replaceChildren();

    if (materiais.length === 0) {

        const mensagem = document.createElement('p');

        mensagem.textContent =
            'Não existem materiais disponíveis.';

        lista.appendChild(mensagem);

        return;

    }

    materiais.forEach(material => {

        const label = document.createElement('label');

        label.className = 'material-option';

        const checkbox = document.createElement('input');

        checkbox.type = 'checkbox';
        checkbox.name = 'materiais';
        checkbox.value = material.id_material;

        const nome = document.createElement('span');

        nome.textContent = material.nome;

        label.appendChild(checkbox);
        label.appendChild(nome);

        lista.appendChild(label);

    });

}


// =====================================
// CARREGAR OPÇÕES DO FORMULÁRIO
// =====================================

async function carregarOpcoesFormulario() {

    try {

    await Promise.all([
            carregarMedicos(),
            carregarTiposTrabalho(),
            carregarMateriais()
        ]);

        document.getElementById('submit-work').disabled = false;

    } catch (erro) {

        console.error('Erro ao carregar formulário:', erro);

        const mensagem = document.getElementById('form-message');

        mensagem.hidden = false;
        mensagem.className = 'erro';

        mensagem.textContent =
            'Não foi possível carregar todas as opções do formulário. Atualize a página e tente novamente.';

    }

}

// =====================================
// ENVIAR ANEXO PARA A API
// =====================================

async function enviarAnexo(idTrabalho, ficheiro, tipo) {

    const formulario = new FormData();

    formulario.append('ficheiro', ficheiro);

    const resposta = await fetch(
        `${API_URL}/trabalhos/${idTrabalho}/${tipo}`,
        {
            method: 'POST',

            headers: {
                'Authorization': `Bearer ${token}`
            },

            body: formulario
        }
    );

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {

        throw new Error(
            dados.erro || `Não foi possível enviar ${ficheiro.name}.`
        );

    }

    return dados;

}


// =====================================
// ENVIAR TODOS OS ANEXOS
// =====================================

async function enviarAnexos(idTrabalho) {

    const erros = [];

    for (const fotografia of fotografias.files) {

        try {

            await enviarAnexo(
                idTrabalho,
                fotografia,
                'fotografias'
            );

        } catch (erro) {

            erros.push({
                ficheiro: fotografia.name,
                tipo: 'fotografias',
                erro: erro.message
            });

        }

    }

    if (natureza.value === 'digital') {

        for (const ficheiro of ficheirosSTL.files) {

            try {

                await enviarAnexo(
                    idTrabalho,
                    ficheiro,
                    'ficheiros'
                );

            } catch (erro) {

                erros.push({
                    ficheiro: ficheiro.name,
                    tipo: 'ficheiros',
                    erro: erro.message
                });

            }

        }

    }

    return erros;

}

// =====================================
// CRIAR NOVO TRABALHO
// =====================================

const formularioTrabalho =
    document.getElementById('new-work-form');

const botaoCriarTrabalho =
    document.getElementById('submit-work');

let trabalhoCriado = null;
let aEnviar = false;


// =====================================
// MENSAGENS DO FORMULÁRIO
// =====================================

function mostrarMensagemFormulario(texto, tipo) {

    const mensagem = document.getElementById('form-message');

    mensagem.textContent = texto;
    mensagem.className = tipo;
    mensagem.hidden = false;

    mensagem.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });

}


// =====================================
// SUBMETER FORMULÁRIO
// =====================================

formularioTrabalho.addEventListener('submit', async evento => {

    evento.preventDefault();

    if (aEnviar || trabalhoCriado !== null) {
        return;
    }

    if (!formularioTrabalho.reportValidity()) {
        return;
    }

    if (!painelMedico.hidden) {

        mostrarMensagemFormulario(
            'Guarde ou cancele o registo do médico antes de continuar.',
            'erro'
        );

        return;

    }

    const dentes = odontograma
        ? odontograma.obterDentes()
        : [];

    if (dentes.length === 0) {

        mostrarMensagemFormulario(
            'Selecione pelo menos um dente no odontograma.',
            'erro'
        );

        return;

    }

    const nomePaciente =
        document.getElementById('paciente').value.trim();

    if (!nomePaciente) {

        mostrarMensagemFormulario(
            'Indique o nome do paciente.',
            'erro'
        );

        return;

    }

    const materiaisSelecionados = Array.from(
        document.querySelectorAll(
            '#materiais input[type="checkbox"]:checked'
        )
    ).map(input => Number(input.value));


    // Dados enviados para a API

    const dadosTrabalho = {

        id_medico: Number(
            document.getElementById('medico').value
        ),

        paciente: {

            nome: nomePaciente,

            sexo: document.getElementById('sexo').value,

            idade: Number(
                document.getElementById('idade').value
            )

        },

        id_tipo_trabalho: Number(
            document.getElementById('tipo-trabalho').value
        ),

        natureza: natureza.value,

        material_a_enviar: natureza.value === 'fisico'
            ? document.getElementById('material-enviar').value.trim()
            : null,

        cor: document.getElementById('cor').value.trim() || null,

        data_proxima_consulta:
            document.getElementById('data-consulta').value || null,

        notas_iniciais:
            document.getElementById('observacoes').value.trim() || null,

        dentes: dentes,

        materiais: materiaisSelecionados

    };


    // Bloquear alterações durante o envio

    aEnviar = true;

    const controlos = Array.from(
        formularioTrabalho.querySelectorAll(
            'input, select, textarea, button'
        )
    );

    const estadosAnteriores = controlos.map(
        elemento => elemento.disabled
    );

    controlos.forEach(elemento => {
        elemento.disabled = true;
    });

    botaoCriarTrabalho.textContent = 'A criar trabalho...';

    document.getElementById('form-message').hidden = true;

    let resultadoIncerto = false;

    try {

        // Criar trabalho na base de dados

        resultadoIncerto = true;

        const resposta = await fetch(`${API_URL}/trabalhos`, {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },

            body: JSON.stringify(dadosTrabalho)

        });

        const dados = await resposta.json();

        if (!resposta.ok) {

            resultadoIncerto = resposta.status >= 500;

            if (resposta.status === 401) {
                terminarSessao();
                return;
            }

            throw new Error(
                Array.isArray(dados.detalhes)
                    ? dados.detalhes.join(' ')
                    : dados.erro || 'Não foi possível criar o trabalho.'
            );

        }

        if (!dados.id_trabalho) {
            throw new Error('A API não devolveu o ID do trabalho.');
        }

        trabalhoCriado = dados.id_trabalho;
        resultadoIncerto = false;


        // Enviar fotografias e ficheiros

        botaoCriarTrabalho.textContent = 'A enviar anexos...';

        const errosAnexos = await enviarAnexos(trabalhoCriado);


        // Verificar se algum anexo falhou

        if (errosAnexos.length > 0) {

            const nomes = errosAnexos
                .map(item => item.ficheiro)
                .join(', ');

            mostrarMensagemFormulario(
                `O trabalho n.º ${trabalhoCriado} foi criado, ` +
                `mas não foi possível enviar: ${nomes}. ` +
                'Não crie novamente o trabalho.',
                'erro'
            );

            botaoCriarTrabalho.textContent = 'Trabalho criado';

            return;

        }


        // Trabalho criado com sucesso

        mostrarMensagemFormulario(
            'Trabalho criado com sucesso! Aguarda aceitação pelo laboratório.',
            'sucesso'
        );

        botaoCriarTrabalho.textContent = 'Trabalho criado';

        setTimeout(() => {

            window.location.href = 'dashboard.html';

        }, 2000);

    } catch (erro) {

        console.error('Erro ao criar trabalho:', erro);

        if (trabalhoCriado !== null) {

            mostrarMensagemFormulario(
                `O trabalho n.º ${trabalhoCriado} foi criado, ` +
                'mas ocorreu um erro no envio dos anexos.',
                'erro'
            );

        } else if (resultadoIncerto) {

            mostrarMensagemFormulario(
                'Não foi possível confirmar a criação do trabalho. ' +
                'Consulte o Dashboard antes de tentar novamente.',
                'erro'
            );

            botaoCriarTrabalho.textContent = 'Verificar Dashboard';

        } else {

            mostrarMensagemFormulario(
                erro.message,
                'erro'
            );

        }

    } finally {

        aEnviar = false;

        if (trabalhoCriado === null && !resultadoIncerto) {

            controlos.forEach((elemento, indice) => {

                elemento.disabled = estadosAnteriores[indice];

            });

            botaoCriarTrabalho.innerHTML =
                '<i data-lucide="check"></i> Criar trabalho';

            if (window.lucide) {
                lucide.createIcons();
            }

        }

    }

});

// =====================================
// 11. INICIALIZAR PÁGINA
// =====================================

atualizarNatureza();
verificarSessao();