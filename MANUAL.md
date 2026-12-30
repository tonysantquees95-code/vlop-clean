# Manual — Vlop Clean

> Escrito para a Vetorial Tech. Não contém segredos: só diz ONDE ficam. Visão de todos os apps: Manual da Vetorial Tech (Drive).

Otimizador, organizador, cofre, leitor de documentos, ferramentas de PDF e scanner. Android, Windows e web (`/pdf/`).

## Onde fica cada coisa
- `core/src/*.rs` (Windows): hardware, desempenho, limpeza, organizador, programas, segurança.
- `app/src/leitor/` (Word/Excel/PowerPoint/PDF no próprio XML), `app/src/pdf/` (ferramentas: uma entrada em `ferramentas.ts` cada), `app/src/scanner/` (escanear, recorte, OCR offline), `app/src/cofre/`, `app/src/pdfweb/` (versão de navegador), `app/src/ponte/` (Tauri/Android/demo).
- `android/src/`: código nativo (documentos, widgets, `VindexPlugin`). `desktop/`: Tauri.

## Regras
- A página `/pdf/` do site é montada pelo servidor a partir deste repositório: mexeu em PDF, rode a publicação do servidor de novo.
- Vindex PDF web sem limite de downloads (pede só o Vetorial ID) é decisão de negócio: não mexa sem pedido.

## Padrão da suíte (vale para este app)
- `novidades.ts` / `Novidades.kt`: tela "O que há de novo"; `apresentacao.ts`: tour e termos (`VERSAO_DOS_TERMOS`).
- `teste/` (lógica) e `teste/seguranca.test.mjs` (segurança; se falha, a publicação para); `teste-visual/` (7 tamanhos).
- `FeedbackDoApp`: "Enviar feedback / Reportar erro" abre a página do servidor.
- Atualização por dentro: o app pergunta ao servidor `/atualizacao`, que olha as publicações (tags) deste repositório. Só baixa da release oficial (`vlop-clean`, aceitando o nome antigo `Vindex-` na transição), com SHA-256 obrigatório e reconferido antes de instalar; o APK publicado sai de `assembleRelease` (não depurável), assinado com a chave permanente de sempre.
- A chave de assinatura dos APKs não está aqui: o fluxo pede ao servidor (`REPOS_PERMITIDOS`).


## Como voltar atrás se algo quebrar
- No GitHub: aba **Actions** mostra o fluxo vermelho; **Code › Commits** mostra o commit culpado; abra o commit e toque em **⋯ › Revert** (cria um commit novo que desfaz o anterior).
- O número da versão sempre sobe: a versão boa volta como número novo, nunca se republica um número antigo.
- Banco de dados e dados dos usuários não voltam com o código (migrações só andam para frente).

## Movimentações importantes
Uma linha por mudança que valha lembrar (a mais nova em cima). O Painel Dev também mostra os últimos commits automaticamente.

| Data | O que mudou | Onde |
| --- | --- | --- |
| 2026-12-30 | App inteiro em inglês quando a pessoa escolhe English em Ajustes: telas, avisos e mensagens do Android/computador. Saiu o texto com os pacotes antigos (R$ 70 e R$ 100). Pull request agora roda a conferência (testes, tipos, build e telas) sem publicar | `app/src/idioma-telas.ts`, `idioma-nativo.ts`, `idioma.ts` (`tf`, `tExato`), `teste/idioma-telas.test.mjs`, cenários `en-*`, `.github/workflows/app.yml` |
| 2026-12-25 | Nova ferramenta PDF escaneado para Word e Excel: lê o papel escaneado mantendo colunas e tabelas (grade desenhada ou só listras) e leva as tabelas para a planilha; tudo no aparelho, também no Linux e na web (PDFácil) | `app/src/pdf/layout.ts`, `app/src/pdf/lerComLayout.ts`, `app/src/pdf/ferramentas.ts`, `app/src/pdf/navegador.ts` (`cinzaDe`, `apagarRetas`), `app/src/scanner/ocrNavegador.ts` (`layout`) |
| 2026-12-11 | Auditoria lote 1: APK de release (não depurável) no lugar do debug assinado; atualizadores (Android, Windows e Linux) só aceitam a release oficial do Vlop Clean (repo novo ou antigo) com SHA-256 obrigatório e reconferido antes de instalar, em pasta imprevisível; lista da suíte com repositórios novos e 15 Browser no lugar de Vixial (teste de nomes barra o nome antigo) | `.github/workflows/app.yml`, `app/teste/seguranca.test.mjs`, `app/src/atualizacao.ts`, `app/src/suite.ts`, `app/src/suiteServidor.ts`, `desktop/src-tauri/src/main.rs`, `android/src/Suite.java`, `android/src/VindexPlugin.java` |
| 2026-12-10 | Compartilhar arquivos no Explorar (Android: folha do sistema com 1 ou vários; computador: Mostrar na pasta) e Acesso rápido no Painel; atalhos do ícone (Arquivos, Downloads) | `android/src/VindexPlugin.java` (`compartilharArquivos`), `MainActivity.java` (`vindex_atalho`), `android/res/xml/atalhos.xml`, `telas/Explorar.tsx`, `telas/Painel.tsx`, `.github/workflows/app.yml` |
| 2026-12-06 | Teste `nomes.test.mjs`: barra nome antigo em texto visível (roda com os outros testes e na publicação) | `app/teste/nomes.test.mjs`, `nomes.permitidos.json` |
| 2026-12-06 | Nomes visíveis alinhados: Mayvis AI, RoyalHub e Vlop Clean; saem da lista de apps que o Vlop Clean instala/atualiza o Voxix e o Vexperyon (agora dentro do RoyalHub e do Painel Dev) | `android/src/Suite.java`, `app/src/suiteServidor.ts`, `app/src/pdfweb/suite.ts` |
| 2026-12-09 | Widget no Linux: fica fixo (no fundo, em todas as áreas de trabalho, fora da barra de tarefas) e ganhou o botão "Ao ligar o PC", que cria `~/.config/autostart/vlop-clean-widget.desktop` com `--widget`; com esse argumento o app abre só o widget e a janela principal fica na bandeja. Não compilado nem testado na sessão (sem Rust no PC); o CI compila | `desktop/src-tauri/src/main.rs` (`criar_widget`, `widget_ao_ligar`), `app/src/telas/Widget.tsx` |
| 2026-12-06 | Renomeado: Vindexial passa a se chamar Vlop Clean (só o nome visível). Ficaram como estavam, de propósito: identificador `tech.vetorial.vindex`, nomes de classes e arquivos, a pasta `Downloads/Vindex`, a pasta `Vindex-Quarentena`, o nome do instalador (`VindexSetup.exe`, `Vindex.apk`, `Vindex.deb`) e o `productName` do Windows, para não quebrar atualização nem arquivos de quem já usa. A página web do PDF passou a se chamar PDFácil | `capacitor.config.json`, `tauri.conf.json`, `app/src/**`, `desktop/src-tauri/linux/` |
| 2026-12-04 | Ferramentas de PDF: busca, usadas por último, favoritas e Organizar páginas arrastando as miniaturas | `app/src/pdf/preferencias.ts`, `OrganizarPaginas.tsx`, `GradeDeFerramentas.tsx` |
| 2026-12-04 | Vindexial PDF web sem limite diário de downloads (continua pedindo o Vetorial ID) | `servidor/src/pdf/uso.js` (repositório do servidor), `app/src/pdfweb/` |
| 2026-12-03 | Versão para Linux (pacote `.deb`): inicialização, discos, vídeo, proteção, programas e atualização próprios; mesmas telas do Windows | `core/src/linux.rs`, `desktop/src-tauri/tauri.linux.conf.json`, `desktop/src-tauri/linux/`, job `linux` do fluxo |
| 2026-12-02 | Nome visível passou de Vindex para Vindexial; pastas, pacotes, repositórios e instaladores não mudaram | textos do app, novidades |
| 02/12/2026 | Ferramentas de PDF no site (`/pdf/`) com modo claro/escuro (botão ☀/☾, mesma escolha do vetorial.tech, chave `vt-tema`); o app instalado não muda | `app/src/pdfweb/main.tsx`, `web.css` |
| 29/11/2026 | Vexperyon entrou na suíte do Vindex no Android (reconhecimento, assinatura oficial e atualização) | `android/src/Suite.java`, `app/src/suiteServidor.ts` |
| 29/11/2026 | Menu trocado pelo padrão da suíte (modelo: Painel Dev, `barra.css`): grupos, Ir para, item encaixado no trilho de atalhos | menu |
| 2026-11-29 | Visual novo da suíte: logo com o menu abaixo (celular), marca do app no fundo, quadros e menu em vidro | `app/src/App.tsx`, `app/src/index.css`, `app/public/marca.svg` |
| 2026-11-28 | Aba Conta: atalho para apagar a conta no site (publicar o servidor antes) | `app/src/telas/MinhaConta.tsx` |
| 2026-11-28 | 7 temas prontos em Ajustes › Personalizar (mais o Original, que não muda). O tema troca as variáveis de cor do app; no Android o fundo atrás das barras acompanha, e o widget do Windows também. Cor nova na tela = variável do tema, nunca código fixo | `app/src/ajustes.ts` (`TEMAS`), `index.css`, `VindexPlugin.corDasBarras`, `MainActivity.pintarFundo` |
| 2026-11-28 | Emojis usados como ícone de tela viraram desenhos no padrão de ícones do app (apresentação, permissões e botões). Regra: ícone novo nunca é emoji; o teclado de emojis do chat continua. | `app/src/icones.tsx` e telas |
| 2026-11-27 | Etapa 3 do editor de foto: texto, seta, desenho, borrar e tarja (presos ao conteúdo mesmo depois de girar), formato 3:4, encaixar com fundo e tamanho da cópia | `app/src/leitor/marcas.ts`, `edicao.ts`, `edicaoDom.ts`, `EditorDeFoto.tsx`; `teste/marcas.test.mjs` |
| 2026-11-27 | Etapa 2: ZIP com senha no Android e criação de ZIP/7z com senha com conferência de espaço; importação de senhas do Chrome no Cofre (limite de 1 MB do cofre conferido antes de gravar); aba Desempenho no Android com testes; “Liberar RAM” sem efeito no Android 14+ passou a ser avisado; botão “Verificar tudo” na Segurança; termos corrigidos (versão 2, sem a “varredura com IA” que não existia), com novo aceite sem repetir a apresentação | `android/src/Compactador.java`, `core/src/arquivos.rs`, `app/src/cofre/importar.ts`, `android/src/Testes.java`, `app/src/telas/DesempenhoAndroid.tsx`, `app/src/verificarTudo.ts` |
| 2026-11-27 | Correções que protegem o arquivo: Word/PowerPoint mexem só nas letras trocadas (links, notas, campos e formatação ficam); linha vazia do Word não engole a seguinte; célula de tabela não fica sem parágrafo; Excel entende vírgula, mostra datas, grava fórmulas em português no formato do Excel e não quebra fórmula compartilhada; CSV antigo abre com acentos | `app/src/leitor/trocas.ts`, `formulas.ts`, `docx.ts`, `pptx.ts`, `planilha.ts`; `teste/edicao-office.test.mjs` |
| 2026-11-27 | Pergunta de gerenciador principal e escolha de pasta deixaram de usar a caixa do Android: agora são desenhadas pelo app (o Android só guarda a resposta e lista as pastas). Dá para reabrir a pergunta em Ajustes › Geral | `telas/Principal.tsx`, `EscolhaNaLista.tsx`, `VindexPlugin.java` (`principalEstado`, `principalResponder`, `pastasParaEscolher`) |
| 2026-11-27 | Editor de foto: recortar (livre, 1:1, 4:5, 9:16, 16:9), girar, espelhar, endireitar, brilho/contraste/saturação, filtros, desfazer/refazer e ver original. Salva SEMPRE cópia (redesenhada: sai sem EXIF/GPS); fotos acima de 24 MP são reduzidas | `app/src/leitor/EditorDeFoto.tsx`, `edicao.ts` (contas, testadas em `teste/edicao.test.mjs`), `edicaoDom.ts` |
| 2026-11-27 | Novo nome "Vindex Universal Tools" e novo logo (V + anel de Saturno + lua dourada animada). O `productName`/pasta de instalação `Vindex` NÃO mudou (o Velox acha o app por ela); o nome curto do ícone segue "Vindex". Ícones estáticos gerados por `app/scripts/icone-vindex.mjs` | `app/src/logo.tsx`, `app/scripts/icone-vindex.mjs`, `app/assets/*`, `desktop/app-icon.png` |
| 2026-11-27 | Leitor de imagens (PNG, JPG, WebP, GIF, BMP): zoom, giro, galeria da pasta, miniaturas na lista, Converter em PDF; Android e Windows abrem esses tipos | `app/src/leitor/VerImagem.tsx`, `imagem.ts`, `imagemDom.ts`, `Miniatura.tsx`; `Documentos.java`; `main.rs`; filtros em `app.yml` |
| 2026-11-27 | Manual criado | `MANUAL.md` |
