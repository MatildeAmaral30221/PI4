const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { ESTADO_TRABALHO, DIAS_PRAZO_PROXIMO } = require('../config/estados');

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

    // Etapas (histórico de execução), da mais antiga para a mais recente
    const etapas = await pool.query(
      `SELECT et.id_etapa, te.nome_etapa, et.estado_etapa,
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

module.exports = router;
