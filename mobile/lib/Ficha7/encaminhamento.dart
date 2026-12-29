import 'package:flutter/material.dart';
import 'api.dart';

// =====================================================================
// ENCAMINHAMENTO (parte da Rute)
// Botão que os colegas podem pôr na página do detalhe do trabalho:
//   BotaoEncaminhar(idTrabalho: 4, aoEncaminhar: () { ...recarregar... })
// Termina a etapa em curso e passa o trabalho a outro colaborador.
// Só funciona para o colaborador responsável pela etapa em curso
// (a API confirma isso e devolve um erro se não for o caso).
// =====================================================================
class BotaoEncaminhar extends StatelessWidget {
  const BotaoEncaminhar({super.key, required this.idTrabalho, this.aoEncaminhar});

  final int idTrabalho;
  final VoidCallback? aoEncaminhar; // chamado quando o encaminhamento corre bem

  Future<void> _abrir(BuildContext context) async {
    final encaminhado = await showDialog<bool>(
      context: context,
      builder: (contexto) => _JanelaEncaminhar(idTrabalho: idTrabalho),
    );
    if (encaminhado == true) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Trabalho encaminhado.')),
        );
      }
      aoEncaminhar?.call();
    }
  }

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: () => _abrir(context),
      icon: const Icon(Icons.forward),
      label: const Text('Encaminhar trabalho'),
    );
  }
}

// Janela: escolher o colaborador de destino e escrever observações
class _JanelaEncaminhar extends StatefulWidget {
  const _JanelaEncaminhar({required this.idTrabalho});

  final int idTrabalho;

  @override
  State<_JanelaEncaminhar> createState() => _JanelaEncaminharState();
}

class _JanelaEncaminharState extends State<_JanelaEncaminhar> {
  final TextEditingController _observacoes = TextEditingController();
  List<dynamic> _colaboradores = [];
  int? _destino;
  bool _aCarregar = true;
  bool _aEnviar = false;
  String? _erro;

  @override
  void initState() {
    super.initState();
    _carregarColaboradores();
  }

  @override
  void dispose() {
    _observacoes.dispose();
    super.dispose();
  }

  // GET /colaboradores — os colaboradores ativos (sem o próprio)
  Future<void> _carregarColaboradores() async {
    try {
      final lista = await pedidoApi('GET', '/colaboradores') as List<dynamic>;
      final eu = Sessao.utilizador?['id_colaborador'];
      setState(() => _colaboradores = lista.where((c) => c['id_colaborador'] != eu).toList());
    } on ErroApi catch (erro) {
      setState(() => _erro = erro.mensagem);
    } finally {
      if (mounted) setState(() => _aCarregar = false);
    }
  }

  // POST /trabalhos/:id/etapas/terminar  { acao: "encaminhar", id_colaborador_destino, observacoes }
  //   200 = encaminhado · 400 = falta o destino · 403 = não é o responsável · 409 = sem etapa em curso
  Future<void> _encaminhar() async {
    if (_destino == null) {
      setState(() => _erro = 'Escolha o colaborador.');
      return;
    }
    setState(() {
      _aEnviar = true;
      _erro = null;
    });
    try {
      await pedidoApi('POST', '/trabalhos/${widget.idTrabalho}/etapas/terminar', {
        'acao': 'encaminhar',
        'id_colaborador_destino': _destino,
        if (_observacoes.text.trim().isNotEmpty) 'observacoes': _observacoes.text.trim(),
      });
      if (mounted) Navigator.pop(context, true);
    } on ErroApi catch (erro) {
      setState(() => _erro = erro.mensagem);
    } finally {
      if (mounted) setState(() => _aEnviar = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Encaminhar trabalho'),
      content: _aCarregar
          ? const SizedBox(height: 80, child: Center(child: CircularProgressIndicator()))
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_colaboradores.isEmpty)
                  const Text('Não há outros colaboradores ativos.')
                else
                  DropdownButtonFormField<int>(
                    initialValue: _destino,
                    decoration: const InputDecoration(labelText: 'Colaborador'),
                    items: _colaboradores
                        .map((c) => DropdownMenuItem<int>(
                              value: c['id_colaborador'] as int,
                              child: Text(c['nome'] ?? 'Colaborador'),
                            ))
                        .toList(),
                    onChanged: (valor) => setState(() => _destino = valor),
                  ),
                const SizedBox(height: 12),
                TextField(
                  controller: _observacoes,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Observações (opcional)'),
                ),
                if (_erro != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(_erro!, style: const TextStyle(color: Colors.red)),
                  ),
              ],
            ),
      actions: [
        TextButton(
          onPressed: _aEnviar ? null : () => Navigator.pop(context, false),
          child: const Text('Cancelar'),
        ),
        ElevatedButton(
          onPressed: (_aEnviar || _colaboradores.isEmpty) ? null : _encaminhar,
          child: Text(_aEnviar ? 'A enviar...' : 'Encaminhar'),
        ),
      ],
    );
  }
}
