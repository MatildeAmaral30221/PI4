
import 'package:flutter/material.dart';
import 'api.dart';
import 'tema.dart';
import 'detalhetrabalho.dart';

class PaginaTrabalhos extends StatefulWidget {
  const PaginaTrabalhos({
    super.key,
    required this.colaborador,
  });

  final bool colaborador;

  @override
  State<PaginaTrabalhos> createState() => _PaginaTrabalhosState();
}

class _PaginaTrabalhosState extends State<PaginaTrabalhos> {
  List<dynamic> _trabalhos = [];
  List<dynamic> _disponiveis = [];

  bool _aCarregar = true;
  String? _erro;

  @override
  void initState() {
    super.initState();
    _carregarTrabalhos();
  }

  Future<void> _carregarTrabalhos() async {
    setState(() {
      _aCarregar = true;
      _erro = null;
    });

    try {
      final resposta = await pedidoApi('GET', '/trabalhos');

      List<dynamic> trabalhos = [];

      if (resposta is List) {
        trabalhos = resposta;
      } else if (resposta is Map && resposta['trabalhos'] is List) {
        trabalhos = resposta['trabalhos'];
      }

      List<dynamic> disponiveis = [];

      if (widget.colaborador) {
        final respostaDisponiveis = await pedidoApi(
          'GET',
          '/trabalhos?estado=disponivel',
        );

        if (respostaDisponiveis is List) {
          disponiveis = respostaDisponiveis;
        } else if (respostaDisponiveis is Map &&
            respostaDisponiveis['trabalhos'] is List) {
          disponiveis = respostaDisponiveis['trabalhos'];
        }
      }

      if (!mounted) return;

      setState(() {
        _trabalhos = trabalhos;
        _disponiveis = disponiveis;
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
        return Colors.green;
      case 'standby':
        return Colors.deepOrange;
      case 'finalizado':
        return Colors.teal;
      default:
        return Cores.secundaria;
    }
  }

  String _obterEstado(Map<String, dynamic> trabalho) {
    return (trabalho['estado_trabalho'] ?? 'Por definir').toString();
  }

  String _obterId(Map<String, dynamic> trabalho) {
    return (trabalho['id_trabalho'] ?? trabalho['id'] ?? '?').toString();
  }

  String _obterTitulo(Map<String, dynamic> trabalho) {
    return (trabalho['tipo_trabalho'] ?? 'Trabalho').toString();
  }

  void _abrirDetalhe(Map<String, dynamic> trabalho) {
    final id = int.tryParse(_obterId(trabalho));

    if (id == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Não foi possível identificar o trabalho.'),
        ),
      );
      return;
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => DetalheTrabalho(
          idTrabalho: id,
          colaborador: widget.colaborador,
        ),
      ),
    ).then((_) => _carregarTrabalhos());
  }

  Widget _cartaoTrabalho(Map<String, dynamic> trabalho) {
    final estado = _obterEstado(trabalho);
    final cor = _corEstado(estado);
    final id = _obterId(trabalho);

    return Card(
      elevation: 1,
      margin: const EdgeInsets.only(bottom: 14),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Trabalho #$id',
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.bold,
                      color: Cores.texto,
                    ),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: cor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    _textoEstado(estado),
                    style: TextStyle(
                      color: cor,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              _obterTitulo(trabalho),
              style: const TextStyle(
                fontSize: 14,
                color: Cores.secundaria,
              ),
            ),
            const SizedBox(height: 12),
            const Divider(),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton.icon(
                  onPressed: () => _abrirDetalhe(trabalho),
                  icon: const Icon(Icons.visibility_outlined),
                  label: const Text('Consultar'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _secao(
    String titulo,
    IconData icone,
    List<dynamic> trabalhos,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(icone, color: Cores.primaria),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                titulo,
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.bold,
                  color: Cores.texto,
                ),
              ),
            ),
            Text(
              '${trabalhos.length}',
              style: const TextStyle(
                color: Cores.secundaria,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),

        if (trabalhos.isEmpty)
          const Padding(
            padding: EdgeInsets.only(bottom: 20),
            child: Text(
              'Não existem trabalhos nesta secção.',
              style: TextStyle(color: Cores.secundaria),
            ),
          )
        else
          ...trabalhos.map((item) {
            final trabalho = Map<String, dynamic>.from(item);
            return _cartaoTrabalho(trabalho);
          }),

        const SizedBox(height: 16),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _carregarTrabalhos,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(20),
        children: [
          Text(
            'Trabalhos',
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w600,
              color: Cores.texto,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            widget.colaborador
                ? 'Acompanha os trabalhos do laboratório.'
                : 'Acompanha o estado dos teus trabalhos.',
            style: const TextStyle(
              fontSize: 13,
              color: Cores.secundaria,
            ),
          ),
          const SizedBox(height: 24),

          if (_aCarregar)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(30),
                child: CircularProgressIndicator(),
              ),
            )
          else if (_erro != null)
            Center(
              child: Column(
                children: [
                  const Icon(
                    Icons.error_outline,
                    size: 42,
                    color: Colors.red,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    _erro!,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: _carregarTrabalhos,
                    icon: const Icon(Icons.refresh),
                    label: const Text('Tentar novamente'),
                  ),
                ],
              ),
            )
          else if (widget.colaborador) ...[
            _secao(
              'Trabalhos disponíveis',
              Icons.work_outline,
              _disponiveis,
            ),
            const Divider(),
            const SizedBox(height: 16),
            _secao(
              'Os meus trabalhos',
              Icons.assignment_outlined,
              _trabalhos.where((item) {
                final trabalho = Map<String, dynamic>.from(item);
                return _obterEstado(trabalho).toLowerCase() !=
                    'disponivel';
              }).toList(),
            ),
          ] else if (_trabalhos.isEmpty)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(30),
                child: Text(
                  'Não existem trabalhos para apresentar.',
                  textAlign: TextAlign.center,
                ),
              ),
            )
          else ...[
            Text(
              '${_trabalhos.length} trabalho(s)',
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: Cores.texto,
              ),
            ),
            const SizedBox(height: 12),
            ..._trabalhos.map((item) {
              final trabalho = Map<String, dynamic>.from(item);
              return _cartaoTrabalho(trabalho);
            }),
          ],
        ],
      ),
    );
  }
}
