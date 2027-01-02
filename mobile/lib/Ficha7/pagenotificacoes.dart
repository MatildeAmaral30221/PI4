
import 'package:flutter/material.dart';
import 'api.dart';
import 'tema.dart';

class PaginaNotificacoes extends StatefulWidget {
  const PaginaNotificacoes({super.key});

  @override
  State<PaginaNotificacoes> createState() => _PaginaNotificacoesState();
}

class _PaginaNotificacoesState extends State<PaginaNotificacoes> {
  List<Map<String, dynamic>> _notificacoes = [];
  bool _aCarregar = true;
  String? _erro;

  @override
  void initState() {
    super.initState();
    _carregarNotificacoes();
  }

  Future<void> _carregarNotificacoes() async {
    setState(() {
      _aCarregar = true;
      _erro = null;
    });

    try {
      // O cliente só recebe os trabalhos associados à sua conta.
      final respostaTrabalhos = await pedidoApi(
        'GET',
        '/trabalhos',
      );

      final trabalhos = (respostaTrabalhos as List)
          .map((item) => Map<String, dynamic>.from(item))
          .toList();

      final List<Map<String, dynamic>> resultado = [];

      // Consultar as notas visíveis ao cliente de cada trabalho.
      for (final trabalho in trabalhos) {
        final idTrabalho = trabalho['id_trabalho'];

        if (idTrabalho == null) continue;

        final respostaNotas = await pedidoApi(
          'GET',
          '/trabalhos/$idTrabalho/notas',
        );

        final notas = (respostaNotas as List)
            .map((item) => Map<String, dynamic>.from(item))
            .toList();

        for (final nota in notas) {
          // A API já filtra as notas internas para os clientes.
          resultado.add({
            ...nota,
            'id_trabalho': idTrabalho,
            'tipo_trabalho': trabalho['tipo_trabalho'],
          });
        }
      }

      // As notas mais recentes aparecem primeiro.
      resultado.sort((a, b) {
        final dataA = DateTime.tryParse(
              a['data_criacao']?.toString() ?? '',
            ) ??
            DateTime(2000);

        final dataB = DateTime.tryParse(
              b['data_criacao']?.toString() ?? '',
            ) ??
            DateTime(2000);

        return dataB.compareTo(dataA);
      });

      if (!mounted) return;

      setState(() {
        _notificacoes = resultado;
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

  String _formatarData(dynamic valor) {
    if (valor == null) return 'Data não disponível';

    final data = DateTime.tryParse(valor.toString());

    if (data == null) return valor.toString();

    final dia = data.day.toString().padLeft(2, '0');
    final mes = data.month.toString().padLeft(2, '0');
    final ano = data.year.toString();

    final hora = data.hour.toString().padLeft(2, '0');
    final minuto = data.minute.toString().padLeft(2, '0');

    return '$dia/$mes/$ano às $hora:$minuto';
  }

  Widget _cartaoNotificacao(Map<String, dynamic> notificacao) {
    final idTrabalho = notificacao['id_trabalho'];
    final tipo = notificacao['tipo_trabalho'] ?? 'Trabalho';
    final conteudo = notificacao['conteudo'] ?? '';
    final autor = notificacao['autor'] ?? 'Laboratório';
    final data = notificacao['data_criacao'];

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Cores.borda),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 5,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Cores.primaria.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  Icons.notifications_active_outlined,
                  color: Cores.primaria,
                  size: 23,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Nova nota do laboratório',
                      style: const TextStyle(
                        color: Cores.texto,
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$tipo · Trabalho #$idTrabalho',
                      style: const TextStyle(
                        color: Cores.secundaria,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),

          const SizedBox(height: 14),

          Text(
            conteudo.toString(),
            style: const TextStyle(
              color: Cores.texto,
              fontSize: 14,
              height: 1.4,
            ),
          ),

          const SizedBox(height: 12),
          Divider(color: Cores.borda),
          const SizedBox(height: 5),

          Row(
            children: [
              const Icon(
                Icons.person_outline,
                size: 16,
                color: Cores.secundaria,
              ),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  autor.toString(),
                  style: const TextStyle(
                    color: Cores.secundaria,
                    fontSize: 12,
                  ),
                ),
              ),
              const Icon(
                Icons.access_time,
                size: 15,
                color: Cores.secundaria,
              ),
              const SizedBox(width: 5),
              Text(
                _formatarData(data),
                style: const TextStyle(
                  color: Cores.secundaria,
                  fontSize: 11,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notificações'),
        actions: [
          IconButton(
            onPressed: _carregarNotificacoes,
            tooltip: 'Atualizar',
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _aCarregar
          ? const Center(
              child: CircularProgressIndicator(),
            )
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
                          size: 42,
                        ),
                        const SizedBox(height: 12),
                        const Text(
                          'Não foi possível carregar as notificações.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Cores.texto,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _erro!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: Cores.secundaria,
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _carregarNotificacoes,
                          child: const Text('Tentar novamente'),
                        ),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _carregarNotificacoes,
                  child: _notificacoes.isEmpty
                      ? ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          children: const [
                            SizedBox(height: 110),
                            Icon(
                              Icons.notifications_none,
                              size: 65,
                              color: Cores.secundaria,
                            ),
                            SizedBox(height: 16),
                            Text(
                              'Não tens notificações.',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                color: Cores.texto,
                                fontSize: 17,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            SizedBox(height: 8),
                            Text(
                              'Quando o laboratório adicionar notas '
                              'aos teus trabalhos, elas aparecerão aqui.',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                color: Cores.secundaria,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        )
                      : ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.all(16),
                          children: [
                            Text(
                              '${_notificacoes.length} '
                              '${_notificacoes.length == 1 ? 'notificação' : 'notificações'}',
                              style: const TextStyle(
                                color: Cores.secundaria,
                                fontSize: 13,
                              ),
                            ),
                            const SizedBox(height: 14),
                            ..._notificacoes.map(_cartaoNotificacao),
                          ],
                        ),
                ),
    );
  }
}
