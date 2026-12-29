import 'package:flutter/material.dart';

// Cores usadas na aplicação.
// São as mesmas do backoffice (css/estilos.css), para as duas partes
// do sistema terem o mesmo aspeto: preto, dourado e fundo claro.
class Cores {
  static const preto = Color(0xFF0B0B0B);      // --preto (menu do backoffice)
  static const primaria = Color(0xFFC9A227);   // --dourado
  static const bege = Color(0xFFF6EFD9);       // --dourado-claro
  static const fundo = Color(0xFFF3F3EF);      // --fundo
  static const texto = Color(0xFF1A1A1A);      // --texto
  static const secundaria = Color(0xFF6B6B6B); // --texto-suave
  static const cinza = Color(0xFF6B6B6B);      // --texto-suave
  static const borda = Color(0xFFE3E3DE);      // --borda
  static const verde = Color(0xFF2F8F5B);      // --verde
  static const vermelho = Color(0xFFC0392B);   // --vermelho
}

// Tema da app (botões, cartões, campos de texto e menu de baixo)
// com o mesmo estilo do backoffice.
ThemeData temaLab() {
  final arredondado = RoundedRectangleBorder(borderRadius: BorderRadius.circular(10));

  return ThemeData(
    colorScheme: ColorScheme.fromSeed(
      seedColor: Cores.primaria,
      primary: Cores.preto,
      secondary: Cores.primaria,
      surface: Colors.white,
    ),
    scaffoldBackgroundColor: Cores.fundo,

    // Barra de cima: preta, como o menu lateral do backoffice
    appBarTheme: const AppBarTheme(
      backgroundColor: Cores.preto,
      foregroundColor: Colors.white,
      elevation: 0,
    ),

    // Botão principal: preto com letras brancas (como "Assumir trabalho")
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Cores.preto,
        foregroundColor: Colors.white,
        disabledBackgroundColor: Cores.borda,
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 20),
        shape: arredondado,
        elevation: 0,
      ),
    ),

    // Botão secundário: branco com borda (como "Cancelar")
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Cores.texto,
        side: const BorderSide(color: Cores.borda),
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 20),
        shape: arredondado,
      ),
    ),

    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: Cores.secundaria),
    ),

    // Cartões brancos com borda fina (como os painéis do backoffice)
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: const BorderSide(color: Cores.borda),
      ),
    ),

    // Campos de texto
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      labelStyle: const TextStyle(color: Cores.secundaria),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: Cores.borda),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: Cores.borda),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: Cores.primaria, width: 1.5),
      ),
    ),

    // Menu de baixo: preto, com a opção escolhida a dourado
    bottomNavigationBarTheme: const BottomNavigationBarThemeData(
      backgroundColor: Cores.preto,
      selectedItemColor: Cores.primaria,
      unselectedItemColor: Colors.white60,
      type: BottomNavigationBarType.fixed,
    ),

    snackBarTheme: const SnackBarThemeData(
      backgroundColor: Cores.preto,
      contentTextStyle: TextStyle(color: Colors.white),
    ),
  );
}
