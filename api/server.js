require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/auth', require('./routes/auth'));
app.use('/materiais', require('./routes/materiais'));
app.use('/medicos', require('./routes/medicos'));
app.use('/trabalhos/:idTrabalho/etapas', require('./routes/etapas'));
app.use('/trabalhos/:idTrabalho/notas', require('./routes/notas'));
app.use('/trabalhos/:idTrabalho/historico', require('./routes/historico'));
app.use('/trabalhos/:idTrabalho/fotografias', require('./routes/fotografias'));
app.use('/trabalhos/:idTrabalho/ficheiros', require('./routes/ficheiros'));
app.use('/trabalhos', require('./routes/trabalhos'));
app.use('/encomendas', require('./routes/encomendas'));
app.use('/tipos-etapa', require('./routes/tiposEtapa'));
app.use('/tipos-trabalho', require('./routes/tiposTrabalho'));
app.use('/pacientes', require('./routes/pacientes'));
app.use('/clientes', require('./routes/clientes'));
app.use('/colaboradores', require('./routes/colaboradores'));
app.use('/utilizadores', require('./routes/utilizadores'));
app.use('/notificacoes', require('./routes/notificacoes'));
app.use('/mensagens', require('./routes/mensagens'));
app.use('/atividade', require('./routes/atividade'));
app.use('/notas', require('./routes/notasLista'));

app.get('/', (req, res) => {
  res.json({ mensagem: 'API a funcionar' });
});

app.get('/teste-bd', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT NOW()');
    res.json({ ligado: true, hora: resultado.rows[0].now });
  } catch (erro) {
    res.status(500).json({ ligado: false, erro: erro.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API na porta ${PORT}`));