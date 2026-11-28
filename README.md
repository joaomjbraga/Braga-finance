# Braga Finance

Um aplicativo para celular (Android) para anotar contas a pagar e acompanhar o que já foi quitado. A ideia é funcionar como uma agenda financeira pessoal: você cadastra uma pendência, informa o valor e a data de vencimento, e o app cuida do resto.

Tudo acontece no próprio celular. Não é preciso criar conta nem fazer login, e os dados não são enviados para a internet.

## O que dá para fazer

- **Cadastrar pendências** com nome, credor, valor, vencimento e anotações.
- **Acompanhar o saldo** de cada pendência, com destaque para o que vence hoje, o que está atrasado e o que vem por aí.
- **Registrar pagamentos** parciais ou quitar o valor inteiro de uma vez.
- **Estornar pagamentos** quando algo foi registrado por engano — o registro continua no histórico, mas deixa de contar no saldo.
- **Parcelar uma conta** em até 120 parcelas mensais, com histórico e progresso do plano (pagas, em aberto e canceladas).
- **Repetir uma pendência todo mês**, sem precisar criar uma nova a cada vez.
- **Cancelar e reativar parcelas** de um plano sem apagar o histórico.
- **Receber lembretes** na véspera e no dia do vencimento, às 9h.
- **Buscar e filtrar** as pendências, além de ver tudo em um calendário mensal.
- **Salvar e restaurar seus dados** por meio de um arquivo de backup, ou exportar uma planilha em CSV.

## Como usar

O app tem cinco lugares na barra inferior:

| Lugar | Para que serve |
| --- | --- |
| **Início** | Mostra o resumo, os atalhos e as próximas pendências. |
| **+** (botão do meio) | Abre o formulário para criar uma nova pendência. |
| **Quitadas** | Histórico do que já foi pago. Também permite limpar esse histórico. |
| **Agenda** | Calendário com os vencimentos de cada mês. |
| **Ajustes** | Acesso ao backup e à exportação dos dados. |

Ao tocar em uma pendência, você vê os detalhes, o histórico de pagamentos e pode editar, registrar pagamento, quitar, estornar ou excluir. Parcelas canceladas aparecem no histórico, mas não voltam para a lista de pendências.

## Onde os dados ficam

As pendências, pagamentos, parcelas e recorrências ficam salvos no armazenamento interno do aparelho. Isso significa que:

- os dados não saem do celular;
- desinstalar o app apaga tudo;
- ao trocar de celular, use **Ajustes → Backup e exportação** para gerar um arquivo e restaurá-lo no aparelho novo.

O arquivo de backup contém informações financeiras pessoais, então vale guardá-lo em um lugar seguro.

Os lembretes dependem da permissão de notificações do Android. Se o app não puder avisar, os registros ainda são salvos normalmente.

## Como rodar o projeto

Você precisa ter o Node.js e o Android Studio (com um emulador ou celular conectado) configurados.

```bash
npm install
npx expo start --android
```

Para conferir se o código está consistente:

```bash
npm run typecheck
```

Para gerar um APK de produção, usa-se o EAS (já configurado no projeto):

```bash
eas build --platform android --profile production
```

## Visão rápida da estrutura

- `src/app` — telas e navegação do aplicativo.
- `src/screens` — o conteúdo de cada tela.
- `src/components` — cartões, botões, barra inferior e outros elementos visuais.
- `src/database` — onde os dados são salvos e manipulados.
- `src/notifications` — agendamento dos lembretes.
- `src/services` — criação de backup e exportação em CSV.
- `src/hooks` — a lógica usada pelas telas para carregar e atualizar os dados.
- `src/theme` e `src/assets` — cores, fontes e ilustrações.
- `android` — arquivos usados para gerar o app Android.

O projeto tem interface escura, textos em português e valores em reais. Por enquanto, suporta apenas Android.
