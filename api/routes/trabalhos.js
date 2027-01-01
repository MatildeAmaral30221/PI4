const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');
const { ESTADO_TRABALHO, ESTADO_ENCOMENDA, DIAS_PRAZO_PROXIMO } = require('../config/estados');
const { ACAO, TIPO_NOTIFICACAO, registarHistorico, notificar, utilizadorDoCliente } = require('../utils/registos');

const router = express.Router();

// Todas as rotas deste ficheiro exigem sessão iniciada
router.use(verificarToken);

// Pode ver trabalhos pendentes (ainda não aceites)?
function podeVerPendentes(utilizador) {
  return utilizador.perfil === 'administrador' || utilizador.rececionista === true;
}

// Monta a condição SQL que limita os trabalhos que cada perfil pode ver.
// Devolve o texto da condição e acrescenta os valores ao array "valores".
function filtroPorPerfil(utilizador, valores) {
  if (utilizador.perfil === 'cliente') {
    valores.push(utilizador.id_cliente);
    return `e.id_cliente = $${valores.length}`;
  }
  if (!podeVerPendentes(utilizador)) {
    valores.push(ESTADO_TRABALHO.PENDENTE);
    return `t.estado_trabalho IS DISTINCT FROM $${valores.length}`;
  }
  return 'TRUE';
}

// GET /trabalhos — listar trabalhos
//   Cliente: só os seus
//   Colaborador: os aceites (disponíveis, em execução, em standby e finalizados)
//   Administrador e rececionista: todos, incluindo os pendentes de aceitação
//   Filtros opcionais: ?estado=disponivel  ?natureza=fisico
//   Ordenados pela data limite (os mais urgentes primeiro)
router.get('/', async (req, res) => {
  try {
    const valores = [];
    const condicoes = [filtroPorPerfil(req.utilizador, valores)];

    if (req.query.estado) {
      valores.push(req.query.estado);
      condicoes.push(`t.estado_trabalho = $${valores.length}`);
    }
    if (req.query.natureza) {
      valores.push(req.query.natureza);
      condicoes.push(`t.natureza = $${valores.length}`);
    }

    valores.push(DIAS_PRAZO_PROXIMO);
    const posDias = valores.length;
    valores.push(ESTADO_TRABALHO.FINALIZADO);
    const posFinalizado = valores.length;

    const { rows } = await pool.query(
      `SELECT t.id_trabalho, t.id_encomenda, t.natureza, t.cor, t.estado_trabalho,
              e.id_cliente, e.id_paciente,
              (SELECT COALESCE(array_agg(DISTINCT et.id_colaborador_responsavel), '{}')
                 FROM etapa et WHERE et.id_trabalho = t.id_trabalho) AS colaboradores,
              t.data_criacao, t.data_aceitacao, t.data_limite, t.data_finalizacao,
              tt.nome AS tipo_trabalho,
              c.nome_entidade AS cliente,
              m.nome AS medico,
              p.nome AS paciente,
              (t.data_limite IS NOT NULL
                 AND t.estado_trabalho IS DISTINCT FROM $${posFinalizado}
                 AND t.data_limite <= CURRENT_DATE + $${posDias}::int) AS prazo_proximo
         FROM trabalho t
         JOIN encomenda e ON e.id_encomenda = t.id_encomenda
         LEFT JOIN tipo_trabalho tt ON tt.id_tipo_trabalho = t.id_tipo_trabalho
         LEFT JOIN cliente c ON c.id_cliente = e.id_cliente
         LEFT JOIN medico m ON m.id_medico = e.id_medico
         LEFT JOIN paciente p ON p.id_paciente = e.id_paciente
        WHERE ${condicoes.join(' AND ')}
        ORDER BY t.data_limite ASC NULLS LAST, t.data_criacao DESC`,
      valores
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /trabalhos/:id — ver um trabalho com toda a informação associada
router.get('/:id', async (req, res) => {
  try {
    const valores = [req.params.id];
    const filtro = filtroPorPerfil(req.utilizador, valores);

    const { rows } = await pool.query(
      `SELECT t.*,
              tt.nome AS tipo_trabalho,
              e.id_cliente, c.nome_entidade AS cliente, c.nif AS cliente_nif,
              e.id_medico, m.nome AS medico,
              e.id_paciente, p.nome AS paciente, p.sexo AS paciente_sexo, p.idade AS paciente_idade,
              e.estado_encomenda
         FROM trabalho t
         JOIN encomenda e ON e.id_encomenda = t.id_encomenda
         LEFT JOIN tipo_trabalho tt ON tt.id_tipo_trabalho = t.id_tipo_trabalho
         LEFT JOIN cliente c ON c.id_cliente = e.id_cliente
         LEFT JOIN medico m ON m.id_medico = e.id_medico
         LEFT JOIN paciente p ON p.id_paciente = e.id_paciente
        WHERE t.id_trabalho = $1 AND ${filtro}`,
      valores
    );

    // Se não existe ou o utilizador não tem acesso, responde da mesma forma
    if (!rows[0]) return res.status(404).json({ erro: 'Trabalho não encontrado' });
    const trabalho = rows[0];

    // Dentes do odontograma
    const dentes = await pool.query(
      `SELECT d.id_dente, d.numero_dente, od.observacoes
         FROM odontograma o
         JOIN odontograma_dente od ON od.id_odontograma = o.id_odontograma
         JOIN dente d ON d.id_dente = od.id_dente
        WHERE o.id_trabalho = $1
        ORDER BY d.numero_dente`,
      [trabalho.id_trabalho]
    );
    trabalho.dentes = dentes.rows;

    // Materiais
    const materiais = await pool.query(
      `SELECT mt.id_material, mt.nome, tm.observacoes
         FROM trabalho_material tm
         JOIN material mt ON mt.id_material = tm.id_material
        WHERE tm.id_trabalho = $1
        ORDER BY mt.nome`,
      [trabalho.id_trabalho]
    );
    trabalho.materiais = materiais.rows;

    // O cliente não pode consultar informações internas das etapas
    if (req.utilizador.perfil === 'cliente') {
        trabalho.etapas = [];
        return res.json(trabalho);
    }
    
    // Etapas (histórico de execução), da mais antiga para a mais recente
    const etapas = await pool.query(
      `SELECT et.id_etapa, et.id_tipo_etapa, te.nome_etapa, et.estado_etapa,
              et.id_colaborador_responsavel, et.id_colaborador_destino,
              et.data_inicio, et.data_conclusao, et.acao_fecho,
              et.justificacao_standby, et.observacoes,
              ur.nome AS colaborador_responsavel,
              ud.nome AS colaborador_destino
         FROM etapa et
         LEFT JOIN tipo_etapa te ON te.id_tipo_etapa = et.id_tipo_etapa
         LEFT JOIN colaborador cr ON cr.id_colaborador = et.id_colaborador_responsavel
         LEFT JOIN utilizador ur ON ur.id_utilizador = cr.id_utilizador
         LEFT JOIN colaborador cd ON cd.id_colaborador = et.id_colaborador_destino
         LEFT JOIN utilizador ud ON ud.id_utilizador = cd.id_utilizador
        WHERE et.id_trabalho = $1
        ORDER BY et.data_inicio ASC NULLS LAST`,
      [trabalho.id_trabalho]
    );
    trabalho.etapas = etapas.rows;

    res.json(trabalho);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

const NATUREZAS = ['fisico', 'digital'];
const SEXOS = ['Masculino', 'Feminino', 'Outro'];

// Erro de validação: é devolvido ao utilizador com o código 400
class ErroValidacao extends Error {}

// POST /trabalhos — criar um trabalho
//   Cliente: cria em seu nome (o cliente vem do login)
//   Administrador: cria em nome de qualquer cliente (indica id_cliente no body)
//
//   Body (exemplo):
//   {
//     "id_cliente": 1,                    (só para o administrador)
//     "id_medico": 1,
//     "id_paciente": 3,                   (paciente que já existe) OU
//     "paciente": { "nome": "Ana", "sexo": "F", "idade": 45 },   (paciente novo)
//     "id_tipo_trabalho": 1,
//     "natureza": "fisico",               ("fisico" ou "digital")
//     "material_a_enviar": "Moldagem em silicone",   (só trabalhos físicos)
//     "cor": "A2",
//     "data_proxima_consulta": "2026-12-15",
//     "notas_iniciais": "Texto livre",
//     "dentes": ["11", "12", "21"],       (obrigatório: pelo menos um)
//     "materiais": [8]                    (ids dos materiais)
//   }
router.post('/', exigirPerfil('administrador', 'cliente'), async (req, res) => {
  const b = req.body;
  const { perfil } = req.utilizador;
  const idCliente = perfil === 'cliente' ? req.utilizador.id_cliente : b.id_cliente;

  // Validações que não precisam da base de dados
  const erros = [];
  if (!idCliente) erros.push(perfil === 'cliente'
    ? 'O utilizador não está associado a nenhum cliente'
    : 'Indique o id_cliente');
  if (!b.id_medico) erros.push('Indique o médico responsável (id_medico)');
  if (!b.id_paciente && !b.paciente) erros.push('Indique o paciente (id_paciente ou paciente)');
  if (b.paciente) {
    if (!b.paciente.nome) erros.push('Indique o nome do paciente');
    if (!SEXOS.includes(b.paciente.sexo)) erros.push(`O sexo do paciente deve ser: ${SEXOS.join(', ')}`);
    if (b.paciente.idade == null || b.paciente.idade < 0) erros.push('Indique uma idade válida para o paciente');
  }
  if (!b.id_tipo_trabalho) erros.push('Indique o tipo de trabalho (id_tipo_trabalho)');
  if (!NATUREZAS.includes(b.natureza)) erros.push('A natureza deve ser "fisico" ou "digital"');
  if (!Array.isArray(b.dentes) || b.dentes.length === 0) erros.push('Selecione pelo menos um dente no odontograma');
  if (b.materiais && !Array.isArray(b.materiais)) erros.push('"materiais" deve ser uma lista de ids');
  if (erros.length) return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    // 1. O médico tem de estar associado ao cliente
    const assoc = await ligacao.query(
      'SELECT 1 FROM cliente_medico WHERE id_cliente = $1 AND id_medico = $2',
      [idCliente, b.id_medico]
    );
    if (!assoc.rows.length) throw new ErroValidacao('O médico indicado não está associado a este cliente');

    // 2. Paciente: usa o existente ou cria um novo
    let idPaciente = b.id_paciente;
    if (!idPaciente) {
      const pac = await ligacao.query(
        'INSERT INTO paciente (nome, sexo, idade) VALUES ($1, $2, $3) RETURNING id_paciente',
        [b.paciente.nome, b.paciente.sexo, b.paciente.idade]
      );
      idPaciente = pac.rows[0].id_paciente;
    }

    // 3. Encomenda (quem pediu, para quem e quando)
    const enc = await ligacao.query(
      `INSERT INTO encomenda (id_cliente, id_medico, id_paciente, id_utilizador_criacao, estado_encomenda)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_encomenda`,
      [idCliente, b.id_medico, idPaciente, req.utilizador.id_utilizador, ESTADO_ENCOMENDA.PENDENTE]
    );
    const idEncomenda = enc.rows[0].id_encomenda;

    // 4. Trabalho
    const trab = await ligacao.query(
      `INSERT INTO trabalho (id_encomenda, id_tipo_trabalho, natureza, material_a_enviar, cor,
                             data_proxima_consulta, notas_iniciais, estado_trabalho)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        idEncomenda,
        b.id_tipo_trabalho,
        b.natureza,
        b.natureza === 'fisico' ? (b.material_a_enviar || null) : null,
        b.cor || null,
        b.data_proxima_consulta || null,
        b.notas_iniciais || null,
        ESTADO_TRABALHO.PENDENTE
      ]
    );
    const trabalho = trab.rows[0];

    // 5. Odontograma e dentes selecionados
    const odo = await ligacao.query(
      'INSERT INTO odontograma (id_trabalho) VALUES ($1) RETURNING id_odontograma',
      [trabalho.id_trabalho]
    );
    const idOdontograma = odo.rows[0].id_odontograma;

    const dentesUnicos = [...new Set(b.dentes.map(String))];
    const dentesBd = await ligacao.query(
      'SELECT id_dente, numero_dente FROM dente WHERE numero_dente = ANY($1::varchar[])',
      [dentesUnicos]
    );
    if (dentesBd.rows.length !== dentesUnicos.length) {
      const encontrados = dentesBd.rows.map(d => d.numero_dente);
      const invalidos = dentesUnicos.filter(d => !encontrados.includes(d));
      throw new ErroValidacao(`Dentes inválidos: ${invalidos.join(', ')}`);
    }
    for (const d of dentesBd.rows) {
      await ligacao.query(
        'INSERT INTO odontograma_dente (id_odontograma, id_dente) VALUES ($1, $2)',
        [idOdontograma, d.id_dente]
      );
    }

    // 6. Materiais
    for (const idMaterial of [...new Set(b.materiais || [])]) {
      await ligacao.query(
        'INSERT INTO trabalho_material (id_trabalho, id_material) VALUES ($1, $2)',
        [trabalho.id_trabalho, idMaterial]
      );
    }

    // 7. Histórico
    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: req.utilizador.id_utilizador,
      acao: ACAO.CRIADO,
      descricao: perfil === 'administrador' ? 'Criado pelo laboratório em nome do cliente' : 'Pedido criado pelo cliente',
      estadoNovo: ESTADO_TRABALHO.PENDENTE
    });

    await ligacao.query('COMMIT');
    res.status(201).json({
      mensagem: 'Trabalho criado e a aguardar aceitação',
      id_trabalho: trabalho.id_trabalho,
      id_encomenda: idEncomenda
    });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro instanceof ErroValidacao) {
      return res.status(400).json({ erro: erro.message });
    }
    if (erro.code === '23503') {
      // Chave estrangeira inválida: um dos ids indicados não existe
      return res.status(400).json({ erro: 'Um dos dados indicados não existe (paciente, tipo de trabalho ou material)' });
    }
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// Só o administrador ou um colaborador com permissão de rececionista
function exigirRececao(req, res, next) {
  const u = req.utilizador;
  if (u.perfil === 'administrador' || u.rececionista === true) return next();
  return res.status(403).json({ erro: 'Só o administrador ou um rececionista pode aceitar trabalhos' });
}

// Valida uma data no formato AAAA-MM-DD e confirma que não é anterior a hoje
function dataLimiteValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto || '')) return false;
  const data = new Date(`${texto}T00:00:00`);
  if (isNaN(data)) return false;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return data >= hoje;
}

// PATCH /trabalhos/:id/aceitar — aceitar um trabalho pendente
//   Body: { "data_limite": "2026-12-20" }   (obrigatória)
//   O trabalho passa a "disponivel" e fica pronto para ser assumido
router.patch('/:id/aceitar', exigirRececao, async (req, res) => {
  const { data_limite } = req.body;
  if (!dataLimiteValida(data_limite)) {
    return res.status(400).json({ erro: 'Indique uma data_limite válida (AAAA-MM-DD), igual ou posterior a hoje' });
  }

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    const { rows } = await ligacao.query(
      'SELECT id_trabalho, id_encomenda, estado_trabalho FROM trabalho WHERE id_trabalho = $1 FOR UPDATE',
      [req.params.id]
    );
    const trabalho = rows[0];
    if (!trabalho) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Trabalho não encontrado' });
    }
    if (trabalho.estado_trabalho !== ESTADO_TRABALHO.PENDENTE) {
      await ligacao.query('ROLLBACK');
      return res.status(409).json({ erro: `Só é possível aceitar trabalhos pendentes (estado atual: ${trabalho.estado_trabalho})` });
    }

    const atualizado = await ligacao.query(
      `UPDATE trabalho
          SET estado_trabalho = $1, data_aceitacao = CURRENT_TIMESTAMP, data_limite = $2
        WHERE id_trabalho = $3
        RETURNING *`,
      [ESTADO_TRABALHO.DISPONIVEL, data_limite, trabalho.id_trabalho]
    );

    // A encomenda fica aceite (a data de aceitação da encomenda é a do primeiro trabalho aceite)
    await ligacao.query(
      `UPDATE encomenda
          SET estado_encomenda = $1, data_aceitacao = COALESCE(data_aceitacao, CURRENT_TIMESTAMP)
        WHERE id_encomenda = $2`,
      [ESTADO_ENCOMENDA.ACEITE, trabalho.id_encomenda]
    );

    await registarHistorico(ligacao, {
      idTrabalho: trabalho.id_trabalho,
      idUtilizador: req.utilizador.id_utilizador,
      acao: ACAO.ACEITE,
      descricao: `Data limite: ${data_limite}`,
      estadoAnterior: trabalho.estado_trabalho,
      estadoNovo: ESTADO_TRABALHO.DISPONIVEL
    });
    await notificar(ligacao, {
      idUtilizador: await utilizadorDoCliente(ligacao, trabalho.id_trabalho),
      idTrabalho: trabalho.id_trabalho,
      tipo: TIPO_NOTIFICACAO.TRABALHO_ACEITE,
      mensagem: `O seu pedido n.º ${trabalho.id_trabalho} foi aceite. Data prevista de conclusão: ${data_limite}.`
    });

    await ligacao.query('COMMIT');
    res.json({ mensagem: 'Trabalho aceite', trabalho: atualizado.rows[0] });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// PATCH /trabalhos/:id/data-limite — alterar a data limite (só administrador)
//   Body: { "data_limite": "2026-12-27" }
router.patch('/:id/data-limite', exigirPerfil('administrador'), async (req, res) => {
  const { data_limite } = req.body;
  if (!dataLimiteValida(data_limite)) {
    return res.status(400).json({ erro: 'Indique uma data_limite válida (AAAA-MM-DD), igual ou posterior a hoje' });
  }
  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');
    const anterior = await ligacao.query(
      'SELECT data_limite FROM trabalho WHERE id_trabalho = $1 AND estado_trabalho <> $2 FOR UPDATE',
      [req.params.id, ESTADO_TRABALHO.PENDENTE]
    );
    if (!anterior.rows[0]) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Trabalho não encontrado ou ainda não aceite' });
    }
    const { rows } = await ligacao.query(
      'UPDATE trabalho SET data_limite = $1 WHERE id_trabalho = $2 RETURNING *',
      [data_limite, req.params.id]
    );
    const dataAnterior = anterior.rows[0].data_limite
      ? new Date(anterior.rows[0].data_limite).toISOString().slice(0, 10)
      : 'sem data';
    await registarHistorico(ligacao, {
      idTrabalho: rows[0].id_trabalho,
      idUtilizador: req.utilizador.id_utilizador,
      acao: ACAO.DATA_LIMITE_ALTERADA,
      descricao: `De ${dataAnterior} para ${data_limite}`
    });

// Notificar o cliente se a data limite foi efetivamente alterada.
if (dataAnterior !== data_limite) {
  await notificar(ligacao, {
    idUtilizador: await utilizadorDoCliente(
      ligacao,
      rows[0].id_trabalho
    ),
    idTrabalho: rows[0].id_trabalho,
    tipo: TIPO_NOTIFICACAO.DATA_LIMITE_ALTERADA,
    mensagem: `A data prevista de conclusão do trabalho n.º ${rows[0].id_trabalho} foi alterada para ${data_limite}.`
  });
}

    await ligacao.query('COMMIT');
    res.json({ mensagem: 'Data limite atualizada', trabalho: rows[0] });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// PUT /trabalhos/:id — editar um trabalho (só administrador)
//   Enunciado: o administrador pode "alterar qualquer informação de um trabalho".
//   Body (todos opcionais, só se altera o que for enviado):
//   {
//     "id_cliente": 2, "id_medico": 8,   (o médico tem de estar associado ao cliente)
//     "paciente": { "nome": "Ana", "sexo": "Feminino", "idade": 45 },
//     "id_tipo_trabalho": 1, "natureza": "fisico", "material_a_enviar": "...",
//     "cor": "A2", "data_proxima_consulta": "2027-01-10", "notas_iniciais": "...",
//     "dentes": ["11", "21"], "materiais": [8],
//     "data_limite": "2027-01-20"   (só em trabalhos já aceites)
//   }
//   200 = alterado · 400 = dados inválidos · 404 = não existe · 409 = trabalho finalizado
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const b = req.body;

  const erros = [];
  if (b.natureza !== undefined && !NATUREZAS.includes(b.natureza)) erros.push('A natureza deve ser "fisico" ou "digital"');
  if (b.paciente) {
    if (!b.paciente.nome) erros.push('Indique o nome do paciente');
    if (!SEXOS.includes(b.paciente.sexo)) erros.push(`O sexo do paciente deve ser: ${SEXOS.join(', ')}`);
    if (b.paciente.idade == null || b.paciente.idade < 0) erros.push('Indique uma idade válida para o paciente');
  }
  if (b.dentes !== undefined && (!Array.isArray(b.dentes) || b.dentes.length === 0)) erros.push('Selecione pelo menos um dente no odontograma');
  if (b.materiais !== undefined && !Array.isArray(b.materiais)) erros.push('"materiais" deve ser uma lista de ids');
  if (b.data_limite && !dataLimiteValida(b.data_limite)) erros.push('A data limite tem de ser igual ou posterior a hoje');
  if (erros.length) return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    const atual = await ligacao.query(
      `SELECT t.*, e.id_paciente, e.id_cliente, e.id_medico
         FROM trabalho t
         JOIN encomenda e ON e.id_encomenda = t.id_encomenda
        WHERE t.id_trabalho = $1
        FOR UPDATE OF t`,
      [req.params.id]
    );
    const t = atual.rows[0];
    if (!t) throw new ErroValidacao('404');
    if (t.estado_trabalho === ESTADO_TRABALHO.FINALIZADO) throw new ErroValidacao('409');

    // 0. Cliente e médico (ficam na encomenda)
    if (b.id_cliente || b.id_medico) {
      const idCliente = b.id_cliente || t.id_cliente;
      const idMedico = b.id_medico || t.id_medico;
      const assoc = await ligacao.query(
        'SELECT 1 FROM cliente_medico WHERE id_cliente = $1 AND id_medico = $2',
        [idCliente, idMedico]
      );
      if (!assoc.rows.length) throw new ErroValidacao('O médico indicado não está associado a este cliente');
      await ligacao.query(
        'UPDATE encomenda SET id_cliente = $1, id_medico = $2 WHERE id_encomenda = $3',
        [idCliente, idMedico, t.id_encomenda]
      );
    }

    // 1. Paciente
    if (b.paciente && t.id_paciente) {
      await ligacao.query(
        'UPDATE paciente SET nome = $1, sexo = $2, idade = $3 WHERE id_paciente = $4',
        [b.paciente.nome, b.paciente.sexo, b.paciente.idade, t.id_paciente]
      );
    }

    // 2. Dados do trabalho (COALESCE: se não vier no pedido, fica o valor atual)
    const natureza = b.natureza ?? t.natureza;
    await ligacao.query(
      `UPDATE trabalho
          SET id_tipo_trabalho = COALESCE($1, id_tipo_trabalho),
              natureza = $2,
              material_a_enviar = $3,
              cor = $4,
              data_proxima_consulta = $5,
              notas_iniciais = $6
        WHERE id_trabalho = $7`,
      [
        b.id_tipo_trabalho || null,
        natureza,
        natureza === 'fisico' ? (b.material_a_enviar ?? t.material_a_enviar) : null,
        b.cor !== undefined ? (b.cor || null) : t.cor,
        b.data_proxima_consulta !== undefined ? (b.data_proxima_consulta || null) : t.data_proxima_consulta,
        b.notas_iniciais !== undefined ? (b.notas_iniciais || null) : t.notas_iniciais,
        t.id_trabalho
      ]
    );

    // 3. Dentes: substitui os dentes do odontograma
    if (b.dentes) {
      let odo = await ligacao.query('SELECT id_odontograma FROM odontograma WHERE id_trabalho = $1', [t.id_trabalho]);
      if (!odo.rows[0]) {
        odo = await ligacao.query('INSERT INTO odontograma (id_trabalho) VALUES ($1) RETURNING id_odontograma', [t.id_trabalho]);
      }
      const idOdontograma = odo.rows[0].id_odontograma;

      const dentesUnicos = [...new Set(b.dentes.map(String))];
      const dentesBd = await ligacao.query(
        'SELECT id_dente, numero_dente FROM dente WHERE numero_dente = ANY($1::varchar[])',
        [dentesUnicos]
      );
      if (dentesBd.rows.length !== dentesUnicos.length) throw new ErroValidacao('Há dentes inválidos no odontograma');

      await ligacao.query('DELETE FROM odontograma_dente WHERE id_odontograma = $1', [idOdontograma]);
      for (const d of dentesBd.rows) {
        await ligacao.query(
          'INSERT INTO odontograma_dente (id_odontograma, id_dente) VALUES ($1, $2)',
          [idOdontograma, d.id_dente]
        );
      }
    }

    // 4. Materiais: substitui a lista
    if (b.materiais) {
      await ligacao.query('DELETE FROM trabalho_material WHERE id_trabalho = $1', [t.id_trabalho]);
      for (const idMaterial of [...new Set(b.materiais)]) {
        await ligacao.query(
          'INSERT INTO trabalho_material (id_trabalho, id_material) VALUES ($1, $2)',
          [t.id_trabalho, idMaterial]
        );
      }
    }

    // 5. Data limite (só se o trabalho já foi aceite e a data mudou)
    const dataAtual = t.data_limite ? new Date(t.data_limite).toISOString().slice(0, 10) : null;
    if (b.data_limite && t.estado_trabalho !== ESTADO_TRABALHO.PENDENTE && b.data_limite !== dataAtual) {
      await ligacao.query('UPDATE trabalho SET data_limite = $1 WHERE id_trabalho = $2', [b.data_limite, t.id_trabalho]);
      await registarHistorico(ligacao, {
        idTrabalho: t.id_trabalho,
        idUtilizador: req.utilizador.id_utilizador,
        acao: ACAO.DATA_LIMITE_ALTERADA,
        descricao: `De ${dataAtual || 'sem data'} para ${b.data_limite}`
      });
    }

    await ligacao.query('COMMIT');
    res.json({ mensagem: 'Trabalho atualizado', id_trabalho: t.id_trabalho });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro instanceof ErroValidacao) {
      if (erro.message === '404') return res.status(404).json({ erro: 'Trabalho não encontrado' });
      if (erro.message === '409') return res.status(409).json({ erro: 'Um trabalho finalizado já não pode ser alterado' });
      return res.status(400).json({ erro: erro.message });
    }
    if (erro.code === '23503') {
      return res.status(400).json({ erro: 'Um dos dados indicados não existe (tipo de trabalho ou material)' });
    }
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

module.exports = router;
