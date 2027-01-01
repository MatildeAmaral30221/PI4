
import 'package:flutter/material.dart';
import 'api.dart';
import 'tema.dart';

class DetalheTrabalho extends StatefulWidget {
  const DetalheTrabalho({
    super.key,
    required this.idTrabalho,
    required this.colaborador,
  });

  final int idTrabalho;
  final bool colaborador;

  @override
  State<DetalheTrabalho> createState() => _DetalheTrabalhoState();
}

class _DetalheTrabalhoState extends State<DetalheTrabalho> {
  Map<String, dynamic>? _trabalho;
  bool _aCarregar = true;
  String? _erro;

  @override
  void initState() {
    super.initState();
    _carregarDetalhe();
  }

  Future<void> _carregarDetalhe() async {
    setState(() {
      _aCarregar = true;
      _erro = null;
    });

    try {
      final resposta = await pedidoApi(
        'GET',
        '/trabalhos/${widget.idTrabalho}',
      );

      if (!mounted) return;

      setState(() {
        _trabalho = Map<String, dynamic>.from(resposta);
        _aCarregar = false;
      });
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _erro = e.toString();
        _aCarregar = false;
      });
    }
  }

  String _textoEstado(String estado) {
    switch (estado.toLowerCase()) {
      case 'pendente':
        return 'Pendente';
      case 'disponivel':
        return 'Disponível';
      case 'encaminhado':
        return 'Encaminhado';
      case 'em_execucao':
        return 'Em execução';
      case 'standby':
        return 'Em espera';
      case 'finalizado':
        return 'Finalizado';
      default:
        return estado.isEmpty ? 'Por definir' : estado;
    }
  }

  Color _corEstado(String estado) {
    switch (estado.toLowerCase()) {
      case 'pendente':
        return Colors.orange;
      case 'disponivel':
        return Colors.blue;
      case 'encaminhado':
        return Colors.purple;
      case 'em_execucao':
        return Cores.verde;
      case 'standby':
        return Colors.deepOrange;
      case 'finalizado':
        return Cores.verde;
      default:
        return Cores.secundaria;
    }
  }

  String _data(dynamic valor) {
    if (valor == null) return 'Não definida';

    final data = DateTime.tryParse(valor.toString());
    if (data == null) return valor.toString();

    return '${data.day.toString().padLeft(2, '0')}/'
        '${data.month.toString().padLeft(2, '0')}/'
        '${data.year}';
  }

  Widget _informacao(String titulo, dynamic valor) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 125,
            child: Text(
              titulo,
              style: const TextStyle(
                color: Cores.secundaria,
                fontSize: 13,
              ),
            ),
          ),
          Expanded(
            child: Text(
              valor == null || valor.toString().isEmpty
                  ? 'Não disponível'
                  : valor.toString(),
              style: const TextStyle(
                color: Cores.texto,
                fontSize: 14,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _cartaoEstado(String estado) {
    final cor = _corEstado(estado);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cor.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: cor.withValues(alpha: 0.25),
        ),
      ),
      child: Row(
        children: [
          Icon(Icons.track_changes, color: cor, size: 28),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Estado atual do trabalho',
                  style: TextStyle(
                    color: Cores.secundaria,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _textoEstado(estado),
                  style: TextStyle(
                    color: cor,
                    fontSize: 17,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  bool _etapaConcluida(Map<String, dynamic> etapa) {
    final estado = (etapa['estado_etapa'] ?? '')
        .toString()
        .toLowerCase();

    return estado == 'concluida' ||
        estado == 'concluído' ||
        estado == 'finalizada' ||
        estado == 'finalizado';
  }

  Widget _cartaoEtapa(
    Map<String, dynamic> etapa,
    int indice,
    int total,
    int indiceAtual,
  ) {
    final concluida = _etapaConcluida(etapa);
    final emCurso = indice == indiceAtual && !concluida;
    final futura = !concluida && !emCurso;

    final nome = (etapa['nome_etapa'] ?? 'Etapa').toString();

    final dourado = Cores.primaria;
    final cinzento = Colors.grey.shade400;

    final corCirculo = futura ? cinzento : dourado;
    final corTexto = futura ? Colors.grey.shade400 : Cores.texto;

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 44,
            child: Column(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: futura ? Colors.white : corCirculo,
                    border: Border.all(
                      color: corCirculo,
                      width: 1.2,
                    ),
                  ),
                  child: Center(
                    child: futura
                        ? Text(
                            '${indice + 1}',
                            style: TextStyle(
                              color: cinzento,
                              fontSize: 14,
                            ),
                          )
                        : const Icon(
                            Icons.check,
                            color: Colors.white,
                            size: 21,
                          ),
                  ),
                ),
                if (indice < total - 1)
                  Expanded(
                    child: Container(
                      width: 1,
                      color: Colors.grey.shade300,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(
                top: 2,
                bottom: 30,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    nome,
                    style: TextStyle(
                      color: corTexto,
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 5),
                  if (concluida)
                    Text(
                      'Concluído',
                      style: TextStyle(
                        color: dourado,
                        fontSize: 14,
                      ),
                    )
                  else if (emCurso)
                    Text(
                      'Em curso',
                      style: TextStyle(
                        color: dourado,
                        fontSize: 14,
                      ),
                    )
                  else if (indice == indiceAtual + 1)
                    Text(
                      'Próxima etapa',
                      style: TextStyle(
                        color: dourado,
                        fontSize: 14,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Trabalho #${widget.idTrabalho}'),
      ),
      body: _aCarregar
          ? const Center(child: CircularProgressIndicator())
          : _erro != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.error_outline,
                          color: Colors.red,
                          size: 40,
                        ),
                        const SizedBox(height: 12),
                        Text(_erro!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: _carregarDetalhe,
                          child: const Text('Tentar novamente'),
                        ),
                      ],
                    ),
                  ),
                )
              : _trabalho == null
                  ? const Center(
                      child: Text('Trabalho não encontrado.'),
                    )
                  : _conteudo(),
    );
  }

  Widget _conteudo() {
    final trabalho = _trabalho!;
    final estado = (trabalho['estado_trabalho'] ?? '').toString();

    final etapas = (trabalho['etapas'] as List? ?? [])
        .map((item) => Map<String, dynamic>.from(item))
        .toList();

    final indiceAtual = etapas.indexWhere(
      (etapa) => !_etapaConcluida(etapa),
    );

    return RefreshIndicator(
      onRefresh: _carregarDetalhe,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          _cartaoEstado(estado),

          const SizedBox(height: 22),

          const Text(
            'Informação do trabalho',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Cores.texto,
            ),
          ),

          const SizedBox(height: 12),

          Card(
            child: Padding(
              padding: const EdgeInsets.all(15),
              child: Column(
                children: [
                  _informacao('Tipo', trabalho['tipo_trabalho']),
                  _informacao('Natureza', trabalho['natureza']),
                  _informacao('Cliente', trabalho['cliente']),
                  _informacao('Médico', trabalho['medico']),
                  _informacao('Paciente', trabalho['paciente']),
                  _informacao('Cor', trabalho['cor']),
                  _informacao('Criação', _data(trabalho['data_criacao'])),
                  _informacao('Prazo', _data(trabalho['data_limite'])),
                  _informacao(
                    'Finalização',
                    _data(trabalho['data_finalizacao']),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 24),

          const Text(
            'Etapas do trabalho',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: Cores.primaria,
            ),
          ),

          const SizedBox(height: 24),

          if (etapas.isEmpty)
            const Padding(
              padding: EdgeInsets.all(12),
              child: Text(
                'Ainda não existem etapas registadas para este trabalho.',
                style: TextStyle(color: Cores.secundaria),
              ),
            )
          else
            Column(
              children: etapas.asMap().entries.map((entrada) {
                return _cartaoEtapa(
                  entrada.value,
                  entrada.key,
                  etapas.length,
                  indiceAtual == -1 ? etapas.length : indiceAtual,
                );
              }).toList(),
            ),

          const SizedBox(height: 20),
        ],
      ),
    );
  }
}
