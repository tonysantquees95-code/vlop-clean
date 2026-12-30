// Idioma da interface: português (padrão) e inglês, no padrão da suíte (Vetorial One/V-Space).
// t('texto em PT') devolve o EN quando o idioma é inglês; sem tradução cadastrada,
// devolve o próprio texto em PT (nunca quebra a tela). O seletor fica nos Ajustes
// (e, discreto, na apresentação e no login, para o testador de fora achar o inglês
// antes de entrar). A escolha fica guardada neste aparelho; ?lang=en no
// endereço também vale (e fica guardado), para link de testador de fora.

export type Lang = "pt" | "en";

const CHAVE = "vindex.idioma";
const ouvintes = new Set<() => void>();
let atual: Lang | null = null;

export function idiomaAtual(): Lang {
  if (atual) return atual;
  try {
    const pedido = new URLSearchParams(location.search).get("lang")?.toLowerCase();
    if (pedido?.startsWith("en") || pedido?.startsWith("pt")) {
      atual = pedido.startsWith("en") ? "en" : "pt";
      try { localStorage.setItem(CHAVE, atual); } catch { /* preferência é melhoria */ }
      try { document.documentElement.lang = atual === "en" ? "en" : "pt-BR"; } catch { /* ok */ }
      return atual;
    }
  } catch { /* sem endereço (teste) */ }
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto === "en" || bruto === "pt") {
      atual = bruto;
      try { document.documentElement.lang = atual === "en" ? "en" : "pt-BR"; } catch { /* ok */ }
      return atual;
    }
  } catch { /* sem armazenamento */ }
  atual = "pt"; // padrão; inglês só pelo seletor ou ?lang=en
  return atual;
}

export function definirIdioma(lang: Lang) {
  atual = lang;
  try { localStorage.setItem(CHAVE, lang); } catch { /* preferência é melhoria */ }
  try { document.documentElement.lang = lang === "en" ? "en" : "pt-BR"; } catch { /* ok */ }
  for (const f of ouvintes) f();
}

export function assinar(f: () => void): () => void {
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
}

/** Versão sem hook, para textos montados fora de componente. */
export function t(pt: string): string {
  return traduzir(idiomaAtual(), pt);
}

export function traduzir(lang: Lang, pt: string): string {
  if (lang !== "en") return pt;
  const direto = EN[pt];
  if (direto) return direto;
  for (const [re, troca] of MODELOS) if (re.test(pt)) return pt.replace(re, troca);
  return pt;
}

/** Frases com número/nome no meio, que o dicionário exato não pega. */
const MODELOS: [RegExp, string][] = [
  [/^Downloads de hoje: (\d+) de (\d+)$/, "Downloads today: $1 of $2"],
  [/^Você usou os (\d+) downloads de hoje$/, "You've used today's $1 downloads"],
  [/^Ir para o banner (\d+)$/, "Go to banner $1"],
  [/^O disco (.+) está ficando cheio\.$/, "Disk $1 is getting full."],
  [/^Salvo: (.+)$/, "Saved: $1"],
  [/^Trabalhando… (\d+) de (\d+)$/, "Working… $1 of $2"],
  [/^Mostrando 50 de (\d+)\. Use “Salvar tudo” para levar todos\.$/, "Showing 50 of $1. Use “Save all” to take them all."],
  [/^Mostrando as (\d+) primeiras páginas\. Para as outras, escreva os números no campo abaixo\.$/, "Showing the first $1 pages. For the others, type the numbers in the field below."],
  [/^Página (\d+)$/, "Page $1"],
  [/^Ver arquivos que serão apagados \((\d+)\)$/, "See files that will be deleted ($1)"],
  [/^Mostrar mais \(restam (\d+)\)$/, "Show more ($1 left)"],
  [/^Página (\d+) de (\d+)$/, "Page $1 of $2"],
  [/^Subir (.+)$/, "Move $1 up"],
  [/^Descer (.+)$/, "Move $1 down"],
  [/^Tirar (.+)$/, "Remove $1"],
  [/^Favoritar: (.+)$/, "Favorite: $1"],
  [/^Tirar dos favoritos: (.+)$/, "Remove from favorites: $1"],
  [/^Abrir de novo: (.+)$/, "Open again: $1"],
  [/^Uso de (.+)$/, "Usage of $1"],
  [/^Disco (.+)$/, "Disk $1"],
  [/^(\d+) núcleos$/, "$1 cores"],
  [/^(\d+) min hoje$/, "$1 min today"],
  [/^saúde (\d+)%$/, "health $1%"], [/^Núcleo (\d+)$/, "Core $1"],
  [/^(\d+) páginas$/, "$1 pages"], [/^1 página$/, "1 page"],
  [/^hoje (.+)$/, "today $1"], [/^ontem (.+)$/, "yesterday $1"],
  [/^Cartão ID · (\d+) de 2 fotos$/, "ID card · $1 of 2 photos"],
  [/^(.+) para o PDF$/, "$1 for the PDF"],
  [/^Gerar PDF · (.+)$/, "Generate PDF · $1"],
  [/^Texto extraído · (\d+) palavras$/, "Extracted text · $1 words"],
  [/^Abrir a página (\d+) em tamanho maior$/, "Open page $1 larger"],
  [/^Mover a página (\d+) para trás$/, "Move page $1 back"],
  [/^Mover a página (\d+) para frente$/, "Move page $1 forward"],
  [/^Girar a página (\d+)$/, "Rotate page $1"],
  [/^Ajustar os cantos da página (\d+)$/, "Adjust the corners of page $1"],
  [/^Apagar a página (\d+)$/, "Delete page $1"],
  [/^Abrir (.+)$/, "Open $1"], [/^Compartilhar (.+)$/, "Share $1"],
  [/^Salvar (.+)$/, "Save $1"], [/^Apagar (.+)$/, "Delete $1"],
  [/^(\d+)% de carga$/, "$1% charged"],
];

const EN: Record<string, string> = {
  // Idioma / seletor
  "Idioma": "Language", "Português": "Português", "English": "English",
  "Idioma da interface. Português é o padrão; inglês para testadores de fora.":
    "Interface language. Portuguese is the default; English for testers abroad.",

  // Navegação / menu (abas, grupos, atalhos, barra da suíte)
  "Painel": "Dashboard", "Otimizar": "Optimize", "Desempenho": "Performance",
  "Widgets": "Widgets", "Arquivos": "Files", "PDF": "PDF", "Regras": "Rules",
  "Descompactar": "Extract", "Desinstalar": "Uninstall", "Segurança": "Security",
  "Cofre": "Vault", "Ajustes": "Settings", "Conta": "Account",
  "Meu aparelho": "My device", "Proteção e conta": "Protection and account",
  "Mais": "More", "Ir para…": "Go to…", "Procurar uma área": "Search for an area",
  "Nenhuma área": "No areas", "Menu": "Menu", "Seções": "Sections", "Atalhos": "Shortcuts",
  "Expandir a barra": "Expand the sidebar", "Recolher a barra": "Collapse the sidebar",
  "Fechar menu": "Close menu", "Abrir menu": "Open menu", "Minha conta": "My account",
  "Versão": "Version", "Versão de desenvolvimento": "Development version",
  "Iniciando…": "Starting…",
  "Toque em voltar de novo para sair": "Tap back again to exit",
  "Modo demonstração: entre no app para ver sua conta.": "Demo mode: sign in to the app to see your account.",
  "Modo demonstração: os números são de exemplo. Instale o Vlop Clean no Windows ou no Android para ler o seu aparelho de verdade.":
    "Demo mode: the numbers are samples. Install Vlop Clean on Windows or Android to read your real device.",
  "O seu plano não inclui o Vlop Clean. Na aba Conta você escolhe o pacote Mayvis AI + Vlop Clean (R$ 70) ou o Completo (R$ 100).":
    "Your plan does not include Vlop Clean. In the Account tab you can choose the Mayvis AI + Vlop Clean bundle (R$ 70) or the Complete one (R$ 100).",
  "A licença do seu Vetorial ID não está ativa. Abra a aba Conta para renovar ou assinar.":
    "Your Vetorial ID license is not active. Open the Account tab to renew or subscribe.",
  "Sua licença está perto de vencer. Renove pela Mayvis AI.": "Your license is about to expire. Renew it through Mayvis AI.",
  "Desfazer": "Undo", "Ok": "OK",

  // Botões e palavras comuns
  "Voltar": "Back", "‹ Voltar": "‹ Back", "Cancelar": "Cancel", "Confirmar": "Confirm",
  "Fechar": "Close", "Salvar": "Save", "Compartilhar": "Share", "Abrir": "Open",
  "Atualizar": "Refresh", "Aplicar": "Apply", "Aplicar agora": "Apply now",
  "Continuar": "Continue", "Próximo ›": "Next ›", "Pular": "Skip",
  "Agora não": "Not now", "Sim, usar": "Yes, use it", "Entendido": "Got it",
  "Tentar de novo": "Try again", "Tentar agora": "Try now", "Copiar": "Copy",
  "Apagar": "Delete", "Remover": "Remove", "Adicionar": "Add", "Buscar": "Search",
  "Todas": "All", "Todos": "All", "Limpar": "Clear", "Pronto": "Done",
  "Opções": "Options", "Carregando…": "Loading…", "Conferindo…": "Checking…",
  "Preparando…": "Preparing…", "Trabalhando…": "Working…", "Procurando…": "Searching…",
  "opcional": "optional", "necessária": "required", "liberada": "allowed", "pendente": "pending",
  "Recentes": "Recent", "Favoritas": "Favorites", "Favoritos": "Favorites",

  // Painel (início)
  "Lendo o seu aparelho…": "Reading your device…", "Este aparelho": "This device",
  "ligado há": "up for", "de": "of", "navegador": "browser", "Demonstração": "Demo",
  "Carga da CPU": "CPU load", "Frequência dos núcleos": "Core frequency", "até": "up to", "boa": "good", "parado": "idle", "saúde": "health",
  "Tudo certo por aqui.": "All good here.", "Que tal liberar mais espaço?": "How about freeing up more space?",
  "A bateria já perdeu boa parte da capacidade.": "The battery has already lost much of its capacity.",
  "A memória está bem pressionada.": "Memory is under a lot of pressure.",
  "O processador está sob carga constante.": "The processor is under constant load.",
  "Otimizar…": "Optimize…",
  "Acesso rápido aos arquivos": "Quick access to files",
  "Downloads": "Downloads", "Documentos": "Documents", "Fotos": "Photos",
  "Vídeos": "Videos", "Todos os arquivos": "All files",
  "CPU": "CPU", "CPU (estimada)": "CPU (estimated)", "RAM": "RAM",
  "livres": "free", "Sem disco lido.": "No disk read.",
  "Temperatura": "Temperature", "Memória virtual": "Virtual memory", "Bateria": "Battery",
  "Sem mais sensores neste aparelho.": "No more sensors on this device.",
  "Ligado há": "Uptime", "Processos": "Processes", "em execução": "running",
  "Rede": "Network", "Processador": "Processor",
  "Consumo em tempo real": "Real-time usage",
  "Apps mais usados hoje": "Most used apps today", "Quem mais consome": "Top consumers",
  "Armazenamento e bateria": "Storage and battery", "Bateria usada": "Battery used",

  // Ajustes
  "Geral": "General", "Personalizar": "Customize",
  "Personalizar o Vlop Clean": "Customize Vlop Clean", "Restaurar padrão": "Restore defaults",
  "Temas prontos": "Ready-made themes",
  "Trocam o app inteiro: fundo, cartões, textos e cores. Botões e ícones continuam do seu jeito.":
    "They change the whole app: background, cards, text and colors. Buttons and icons stay your way.",
  "Original": "Original", "O visual de sempre do Vlop Clean": "The classic Vlop Clean look",
  "Mergulho": "Deep Dive", "Azul profundo com mandarina": "Deep blue with tangerine",
  "Adega": "Wine Cellar", "Vinho escuro, rosé e rubi": "Dark wine, rosé and ruby",
  "Pomar": "Orchard", "Ameixa com verde-limão": "Plum with lime green",
  "Meia-noite": "Midnight", "Azul calmo para usar por horas": "Calm blue for hours of use",
  "Floresta": "Forest", "Verdes com areia": "Greens with sand",
  "Brasa": "Ember", "Grafite quente com âmbar": "Warm graphite with amber",
  "Grafite": "Graphite", "Cinza e prata, bem discreto": "Gray and silver, very discreet",
  "Cor do app": "App color", "Muda os destaques, botões e brilhos em tudo.":
    "Changes highlights, buttons and glows everywhere.",
  "Do tema": "From theme", "Minha cor": "My color",
  "Ciano neon": "Neon cyan", "Violeta": "Violet", "Rosa Mayvis AI": "Mayvis AI pink",
  "Verde": "Green", "Âmbar": "Amber", "Azul": "Blue",
  "Botões": "Buttons", "Formato e estilo dos botões principais.": "Shape and style of the main buttons.",
  "Formato dos botões": "Button shape", "Estilo dos botões": "Button style",
  "Arredondado": "Rounded", "Pílula": "Pill", "Reto": "Straight",
  "Sólido": "Solid", "Degradê": "Gradient", "Contorno": "Outline",
  "Ícones": "Icons", "A espessura e o jeito do traço.": "Stroke thickness and style.",
  "Padrão": "Default", "Fino": "Thin", "Grosso": "Thick", "Suave cheio": "Soft filled",
  "Prévia": "Preview", "Exemplo de interruptor": "Switch example",
  "Código da cor": "Color code", "Clareei um pouco para ler no fundo escuro.":
    "I lightened it a bit so it reads on the dark background.",
  "Tom": "Hue", "Intensidade": "Intensity", "Brilho": "Brightness",
  "Sobre o Vlop Clean": "About Vlop Clean",
  "Rever a apresentação": "Replay the intro", "Termos de uso": "Terms of use",
  "O que há de novo": "What's new", "Enviar feedback": "Send feedback", "Reportar um erro": "Report a bug",
  "Atualizações": "Updates", "Versão instalada:": "Installed version:", "desenvolvimento": "development",
  "Atualizar sozinho": "Update automatically",
  "Procura versão nova ao abrir e a cada 6 horas, baixa sozinho e mostra a barra do download. Você escolhe a hora de instalar.":
    "Looks for a new version on open and every 6 hours, downloads it automatically and shows the download bar. You choose when to install.",
  "Avisa quando tem versão nova e abre o download.": "Lets you know when there is a new version and opens the download.",
  "Verificar atualizações": "Check for updates", "Baixar": "Download",
  "Resposta inesperada do servidor.": "Unexpected response from the server.",
  "Tem versão nova": "There is a new version",
  "Você está na versão mais recente": "You are on the latest version",
  "Versão de desenvolvimento: sem comparação.": "Development version: nothing to compare.",
  "Gerenciador principal": "Default file manager",
  "Escolha se o Vlop Clean abre os downloads e as pastas que outros apps pedirem.":
    "Choose whether Vlop Clean opens the downloads and folders other apps ask for.",
  "Usar o Vlop Clean como principal": "Use Vlop Clean as default",
  "Organização": "Organization",
  "Organizar pastas sozinho": "Organize folders automatically",
  "Arruma por categoria as pastas escolhidas (Downloads e Documentos de início) a cada 6 horas. Você pode desfazer na hora.":
    "Sorts the chosen folders by category (Downloads and Documents to start) every 6 hours. You can undo right away.",
  "Extrair direto ao tocar": "Extract right on tap",
  "Ao tocar num arquivo compactado (ZIP, 7z, RAR…) no Explorar, o Vlop Clean já extrai para uma pasta com o nome dele. Desligado, ele mostra o conteúdo e pergunta.":
    "When you tap a compressed file (ZIP, 7z, RAR…) in Explore, Vlop Clean extracts it straight into a folder with its name. Off, it shows the contents and asks.",
  "Permissões do Android": "Android permissions",

  // Login Vetorial ID / conta / trava
  "Entre com o seu Vetorial ID, o mesmo da Mayvis AI.": "Sign in with your Vetorial ID, the same one as Mayvis AI.",
  "Entrar": "Sign in", "Entrando…": "Signing in…",
  "E-mail do Vetorial ID": "Vetorial ID email", "Senha": "Password",
  "Sua senha do Vetorial ID": "Your Vetorial ID password",
  "Mostrar": "Show", "Ocultar": "Hide", "Não deu certo.": "That didn't work.",
  "Limite de aparelhos ao mesmo tempo": "Limit of devices at the same time",
  "Limite de aparelhos vinculados": "Limit of linked devices",
  "Encerre uma sessão para entrar neste aparelho.": "End a session to sign in on this device.",
  "Remova um aparelho para vincular este.": "Remove a device to link this one.",
  "encerrar": "end session", "remover": "remove",
  "Não tem conta? Crie na Mayvis AI ou": "No account? Create one in Mayvis AI or",
  "no site do Vetorial ID": "on the Vetorial ID website",
  ": o cadastro vale para todos os apps. Esqueceu a senha? Recupere por e-mail ou SMS no mesmo site.":
    ": one sign-up works for every app. Forgot your password? Recover it by email or SMS on the same site.",
  "Seu plano": "Your plan",
  "Conta do dono: acesso total, sem limites.": "Owner account: full access, no limits.",
  "Sem plano ativo.": "No active plan.",
  "Teste grátis: faltam": "Free trial:", "dia(s).": "day(s) left.",
  "Assinatura ativa": "Active subscription", "faltam": "with", "dia(s) pagos": "paid day(s) left",
  "bloqueada": "locked", "liberado": "unlocked", "bloqueado": "locked",
  "não incluído no seu plano": "not included in your plan",
  "Gerenciar conta e assinatura": "Manage account and subscription",
  "Atualizar dados": "Refresh data", "Abrir o Vetorial ID": "Open Vetorial ID",
  "No site você troca o nome, vê os aparelhos conectados e assina ou muda de plano.":
    "On the website you can change your name, see connected devices and subscribe or change plans.",
  "Dados atualizados.": "Data updated.", "Não consegui atualizar.": "I couldn't refresh.",
  "Sair deste aparelho": "Sign out on this device",
  "Apagar minha conta": "Delete my account",
  "Apaga o Vetorial ID e os dados dele em todos os apps da Vetorial Tech. Não tem como desfazer. A confirmação é feita no site, com a sua senha.":
    "Deletes your Vetorial ID and its data in every Vetorial Tech app. This cannot be undone. Confirmation happens on the website, with your password.",
  "Abrir a página para apagar": "Open the deletion page",
  "O seu teste acabou": "Your trial has ended",
  "Para continuar com os serviços, adicione uma forma de pagamento e escolha um plano. Os seus dados continuam guardados.":
    "To keep using the services, add a payment method and choose a plan. Your data stays saved.",
  "Escolher plano e pagar": "Choose a plan and pay",
  "Já paguei: verificar de novo": "I already paid: check again",
  "Sair desta conta": "Sign out of this account",
  "Não consegui gerar o pagamento.": "I couldn't create the payment.",
  "Confirmando a sua conta…": "Confirming your account…",
  "A data e a hora deste aparelho não batem com a do servidor. Ajuste o relógio e conecte-se à internet.":
    "This device's date and time don't match the server's. Fix the clock and connect to the internet.",
  "Faz tempo que este aparelho não confirma a licença. Conecte-se à internet para continuar.":
    "This device hasn't confirmed its license in a while. Connect to the internet to continue.",
  "Conecte-se à internet para confirmar o seu Vetorial ID.": "Connect to the internet to confirm your Vetorial ID.",

  // Apresentação (tour, permissões, termos) — primeira tela do testador
  "Bem-vindo ao Vlop Clean": "Welcome to Vlop Clean",
  "O organizador que cuida dos seus arquivos, do espaço e do desempenho, no celular e no computador.":
    "The organizer that takes care of your files, space and performance, on phone and computer.",
  "Deslize ou toque em Próximo para conhecer as funções.": "Swipe or tap Next to see what it does.",
  "Você pode rever esta apresentação quando quiser, em Ajustes › Sobre o Vlop Clean.":
    "You can replay this intro anytime, in Settings › About Vlop Clean.",
  "Limpa o que sobra e libera espaço, mostrando antes o que será feito.":
    "Cleans up what's left over and frees space, showing you first what will be done.",
  "Abra a aba Otimizar e toque em analisar.": "Open the Optimize tab and tap analyze.",
  "Confira a lista e confirme: nada some sem a sua aprovação.": "Check the list and confirm: nothing disappears without your approval.",
  "Acompanhe em tempo real o uso do processador, da memória, do disco e a temperatura. Na aba Widgets, no Android, você coloca na tela inicial o modelo que preferir: anéis, barras, bateria, memória ou armazenamento.":
    "Follow processor, memory, disk and temperature usage in real time. In the Widgets tab on Android, put your favorite style on the home screen: rings, bars, battery, memory or storage.",
  "No Android, a aba Desempenho mostra os dados do aparelho e faz testes curtos para comparar ele com ele mesmo.":
    "On Android, the Performance tab shows device data and runs short tests to compare it with itself.",
  "No Windows, o widget mostra o uso direto na área de trabalho.": "On Windows, the widget shows usage right on the desktop.",
  "Arquivos e Regras": "Files and Rules",
  "Encontre arquivos rápido e deixe regras organizando downloads e pastas sozinhas.":
    "Find files fast and let rules organize downloads and folders on their own.",
  "Use a busca da aba Arquivos para achar por nome.": "Use the search in the Files tab to find by name.",
  "Em Regras, diga o que mover e para onde; o Vlop Clean arruma sempre que chegar algo novo.":
    "In Rules, say what to move and where; Vlop Clean tidies up whenever something new arrives.",
  "Leitor de documentos": "Document reader",
  "Abre PDF, Word, Excel, PowerPoint, CSV e texto direto no Vlop Clean, para você não precisar de um app para cada tipo. Dá para anotar e assinar PDF, corrigir texto e células, compartilhar, guardar cópia, renomear e imprimir. Fotos abrem aqui também, com editor para recortar, girar, ajustar, aplicar filtros, escrever, desenhar, esconder partes e preparar formatos de Instagram e status.":
    "Opens PDF, Word, Excel, PowerPoint, CSV and text right in Vlop Clean, so you don't need one app per type. You can annotate and sign PDFs, fix text and cells, share, save a copy, rename and print. Photos open here too, with an editor to crop, rotate, adjust, apply filters, write, draw, hide parts and prepare Instagram and status formats.",
  "Toque num documento em qualquer app e escolha o Vlop Clean, ou use Arquivos › Abrir documento.":
    "Tap a document in any app and choose Vlop Clean, or use Files › Open document.",
  "Ao editar, o Vlop Clean guarda uma cópia (em Downloads/Vindex, no Android). O arquivo original só muda se você escolher Salvar no arquivo original.":
    "When you edit, Vlop Clean saves a copy (in Downloads/Vindex on Android). The original file only changes if you choose Save to the original file.",
  "O documento é aberto só no seu aparelho; nada vai para a internet.": "The document opens only on your device; nothing goes to the internet.",
  "Na aba PDF fica o Vlop Clean Scanner (fotografe um papel e receba um PDF limpo) e as ferramentas: juntar, dividir, assinar, preencher formulário, comparar versões, reconhecer texto (OCR), passar PDF escaneado para Word e Excel mantendo colunas e tabelas, comprimir, girar, numerar, proteger com senha e converter entre PDF, Word, Excel e imagem. Ao escolher páginas, você vê a prévia e toca nas que quer. Os arquivos nunca saem do seu aparelho.":
    "The PDF tab holds the Vlop Clean Scanner (photograph a paper and get a clean PDF) and the tools: merge, split, sign, fill forms, compare versions, recognize text (OCR), turn scanned PDFs into Word and Excel keeping columns and tables, compress, rotate, number pages, password-protect and convert between PDF, Word, Excel and image. When choosing pages, you see the preview and tap the ones you want. Files never leave your device.",
  "Descompactar e Desinstalar": "Extract and Uninstall",
  "Abra e crie arquivos compactados (ZIP, 7z, RAR e outros, até com senha) sem programa extra e remova apps que você não usa mais.":
    "Open and create compressed files (ZIP, 7z, RAR and others, even with a password) with no extra program, and remove apps you no longer use.",
  "Em Descompactar, escolha o arquivo e a pasta de destino.": "In Extract, choose the file and the destination folder.",
  "Em Desinstalar, veja o que ocupa mais espaço antes de remover.": "In Uninstall, see what takes the most space before removing.",
  "Segurança e Cofre": "Security and Vault",
  "Em Segurança, o botão Verificar tudo confere a proteção do aparelho, os apps e os arquivos que este aparelho permite olhar. Não é um antivírus. O Cofre guarda senhas, cartões e notas protegidos por uma senha só sua.":
    "In Security, the Check everything button reviews device protection, apps and the files this device allows it to look at. It is not an antivirus. The Vault keeps passwords, cards and notes protected by a password only you know.",
  "Em Segurança, toque em Verificar tudo e veja o que merece atenção e o que não deu para conferir.":
    "In Security, tap Check everything and see what deserves attention and what couldn't be checked.",
  "O Cofre é cifrado no aparelho antes de ir para a sua conta: sem a senha ou o código de recuperação, ninguém abre.":
    "The Vault is encrypted on the device before going to your account: without the password or recovery code, nobody opens it.",
  "Já tem senhas no Chrome? No Cofre, use Importar senhas do Chrome.": "Already have passwords in Chrome? In the Vault, use Import passwords from Chrome.",
  "Sempre atualizado": "Always up to date",
  "Ligue Atualizar sozinho em Ajustes e o Vlop Clean busca versões novas, instala e mostra o que mudou.":
    "Turn on Update automatically in Settings and Vlop Clean looks for new versions, installs them and shows what changed.",
  "Em Ajustes você também muda cores, formato e ícones do app.": "In Settings you can also change the app's colors, shape and icons.",
  "Achou um erro? Em Ajustes › Sobre, toque em Reportar um erro.": "Found a bug? In Settings › About, tap Report a bug.",
  "Permissões": "Permissions", "Tela": "Screen",
  "O Vlop Clean só pede o que precisa. Veja o que é usado e por quê:":
    "Vlop Clean only asks for what it needs. See what is used and why:",
  "Seus arquivos": "Your files",
  "No computador o Vlop Clean lê e organiza as pastas que você usa (Downloads, Documentos…). Ele só move ou apaga o que você confirma ou o que uma regra sua mandar.":
    "On the computer, Vlop Clean reads and organizes the folders you use (Downloads, Documents…). It only moves or deletes what you confirm or what one of your rules tells it to.",
  "Administrador": "Administrator",
  "Para desinstalar programas e fazer TRIM no SSD, o Linux mostra a própria janela de senha, só na hora em que você pedir. O Vlop Clean não vê a senha.":
    "To uninstall programs and TRIM the SSD, Linux shows its own password window, only when you ask. Vlop Clean never sees the password.",
  "Algumas otimizações de disco (como o TRIM) só funcionam se o Vlop Clean for aberto como administrador. Sem isso o resto funciona normalmente.":
    "Some disk optimizations (like TRIM) only work if Vlop Clean is opened as administrator. Without it, everything else works normally.",
  "Internet": "Internet",
  "Para entrar na sua conta, procurar atualizações e guardar o Cofre cifrado na nuvem. Seus arquivos não são enviados.":
    "To sign in to your account, look for updates and store the encrypted Vault in the cloud. Your files are not uploaded.",
  "Atualizamos os termos de uso: corrigimos a parte de privacidade e do Cofre. Leia e aceite para continuar.":
    "We updated the terms of use: we fixed the privacy and Vault parts. Read and accept to continue.",
  "Li e aceito os termos de uso do Vlop Clean.": "I have read and accept the Vlop Clean terms of use.",
  "Aceitar e continuar": "Accept and continue",
  "Vamos liberar o Vlop Clean": "Let's unlock Vlop Clean",
  "Para ler e organizar o seu celular de verdade, o Android pede a sua autorização. Cada permissão abre a tela do sistema: ligue o interruptor e volte aqui.":
    "To really read and organize your phone, Android asks for your authorization. Each permission opens the system screen: flip the switch and come back here.",
  "Libere o acesso aos arquivos para continuar": "Grant file access to continue",
  "As outras são opcionais: você pode liberar depois em Ajustes › Permissões.":
    "The others are optional: you can grant them later in Settings › Permissions.",
  "Liberar nas configurações": "Grant in system settings",
  "Usar o Vlop Clean como gerenciador principal?": "Use Vlop Clean as your default file manager?",
  "Quando um app pedir para abrir os downloads ou uma pasta, o Vlop Clean abre. Na próxima tela escolha o Vlop Clean e toque em \"Sempre\".":
    "When an app asks to open downloads or a folder, Vlop Clean opens. On the next screen choose Vlop Clean and tap \"Always\".",
  "Não consegui abrir a escolha do Android.": "I couldn't open Android's chooser.",

  "1. O que é o Vlop Clean": "1. What Vlop Clean is",
  "O Vlop Clean é um aplicativo da Vetorial Tech para organizar arquivos, liberar espaço e acompanhar o desempenho do aparelho. Nesta fase ele está em testes (beta): pode ter erros e mudar sem aviso.":
    "Vlop Clean is a Vetorial Tech app to organize files, free up space and follow your device's performance. At this stage it is in testing (beta): it may have bugs and change without notice.",
  "2. Conta": "2. Account",
  "Você entra com o seu Vetorial ID. Você é responsável pela sua conta e pelo que é feito com ela.":
    "You sign in with your Vetorial ID. You are responsible for your account and for what is done with it.",
  "3. Arquivos e mudanças no aparelho": "3. Files and changes on the device",
  "O Vlop Clean só mexe em arquivos quando você confirma ou quando você cria uma regra automática. Mover, apagar, descompactar e desinstalar alteram o aparelho; confira sempre antes de confirmar e mantenha cópia do que é importante.":
    "Vlop Clean only touches files when you confirm or when you create an automatic rule. Moving, deleting, extracting and uninstalling change the device; always check before confirming and keep copies of what matters.",
  "4. Permissões": "4. Permissions",
  "O Vlop Clean só usa as permissões explicadas na tela anterior, para o fim descrito. Você pode retirá-las a qualquer momento nas configurações do aparelho; algumas funções deixam de funcionar sem elas.":
    "Vlop Clean only uses the permissions explained on the previous screen, for the purpose described. You can withdraw them anytime in the device settings; some features stop working without them.",
  "5. Privacidade": "5. Privacy",
  "Seus arquivos ficam no aparelho: o Vlop Clean não os envia para a Vetorial Tech nem usa inteligência artificial para analisá-los. A internet é usada para entrar na sua conta, procurar atualizações e guardar o Cofre, que sobe cifrado. Feedback e relato de erro só são enviados quando você manda, com o que você escrever, a versão do app, informações do aparelho e o contato, se você informar.":
    "Your files stay on the device: Vlop Clean does not send them to Vetorial Tech nor use artificial intelligence to analyze them. The internet is used to sign in to your account, look for updates and store the Vault, which uploads encrypted. Feedback and bug reports are only sent when you send them, with what you write, the app version, device information and your contact, if you provide it.",
  "6. Cofre": "6. Vault",
  "O Cofre é cifrado no seu aparelho antes de ser guardado na sua conta. Se você perder a senha do cofre e o código de recuperação, a Vetorial Tech não consegue recuperar o conteúdo.":
    "The Vault is encrypted on your device before being stored in your account. If you lose the vault password and the recovery code, Vetorial Tech cannot recover the contents.",
  "7. Garantias": "7. Warranties",
  "O Vlop Clean é oferecido como está. Apesar do cuidado, a Vetorial Tech não se responsabiliza por perdas de dados decorrentes do uso, por isso mantenha cópias de segurança.":
    "Vlop Clean is provided as is. Despite our care, Vetorial Tech is not responsible for data loss resulting from use, so keep backup copies.",
  "8. Mudanças": "8. Changes",
  "Estes termos podem mudar. Quando mudarem, o Vlop Clean pede que você aceite de novo antes de continuar.":
    "These terms may change. When they do, Vlop Clean asks you to accept them again before continuing.",
  // PDF: aba, scanner e grade de ferramentas
  "Abrindo as ferramentas…": "Opening the tools…",
  "Escanear, juntar, dividir, comprimir e converter PDFs, no seu aparelho.":
    "Scan, merge, split, compress and convert PDFs, on your device.",
  "Ferramentas de PDF": "PDF tools",
  "Fotografe um papel e receba um PDF limpo. Nada sai do seu aparelho.":
    "Photograph a paper and get a clean PDF. Nothing leaves your device.",
  "Fotografe a frente e depois o verso (2 fotos). As duas saem numa folha A4, no tamanho real do cartão, prontas para imprimir.":
    "Photograph the front and then the back (2 photos). Both come out on one A4 sheet, at the card's real size, ready to print.",
  "Importar imagens": "Import images", "Câmera": "Camera", "Escolher imagens": "Choose images",
  "Recomeçar": "Start over", "Páginas": "Pages", "Toque para ver": "Tap to view",
  "Os PDFs que você digitalizar aparecem aqui, guardados só neste aparelho.":
    "The PDFs you scan show up here, kept only on this device.",
  "Buscar pelo nome ou pelo texto do papel": "Search by name or by the text on the paper",
  "Buscar nos recentes": "Search recent scans", "Digitalizações recentes": "Recent scans",
  "Nova digitalização": "New scan", "Ver o PDF": "View the PDF",
  "Buscar ferramenta": "Search tools", "Buscar ferramenta: juntar, senha, Word…": "Search tools: merge, password, Word…",
  "Usadas por último": "Recently used", "Resultado da busca": "Search results",
  "ferramenta": "tool", "ferramentas": "tools",
  "Nenhuma ferramenta com esse nome. Tente outra palavra.": "No tool with that name. Try another word.",
  "Formato do arquivo": "File format",
  "Organizar": "Organize", "Converter": "Convert", "Editar": "Edit",
  "Imagem": "Image", "Imagens": "Images",
  "Tudo para organizar, reduzir, editar e proteger PDFs.": "Everything to organize, shrink, edit and protect PDFs.",
  "Converta entre Word, PDF e Excel.": "Convert between Word, PDF and Excel.",
  "Converta planilhas entre Excel, PDF e Word.": "Convert spreadsheets between Excel, PDF and Word.",
  "Transforme fotos em PDF e páginas de PDF em imagens.": "Turn photos into PDFs and PDF pages into images.",
  "Voltar às ferramentas": "Back to tools",
  "Adicionar mais": "Add more", "Trocar o arquivo": "Replace the file",
  "Seus arquivos não saem do aparelho: tudo é feito aqui mesmo.":
    "Your files don't leave the device: everything is done right here.",
  "Este PDF tem senha": "This PDF has a password", "Digite a senha do PDF": "Type the PDF password",
  "Salvar tudo (.zip)": "Save all (.zip)",
  "Não consegui salvar.": "I couldn't save.", "Não consegui compartilhar.": "I couldn't share.",
  "Carregando as páginas…": "Loading the pages…", "Tamanho": "Size",
  "Tamanho das páginas": "Page size", "Páginas do PDF": "PDF pages",
  "Pequeno": "Small", "Médio": "Medium", "Grande": "Large",
  "Escolher PDF": "Choose PDF", "Escolher PDFs": "Choose PDFs",
  "Escolher imagem": "Choose image",
  "Documento do Word": "Word document", "Documentos do Word": "Word documents",
  "Escolher o Word": "Choose the Word file", "Escolher documentos": "Choose documents",
  "Planilha": "Spreadsheet", "Planilhas": "Spreadsheets",
  "Escolher a planilha": "Choose the spreadsheet", "Escolher planilhas": "Choose spreadsheets",

  // Ferramentas PDF: títulos e descrições
  "Juntar PDF": "Merge PDF", "Une vários PDFs em um só, na ordem que você escolher.":
    "Joins several PDFs into one, in the order you choose.",
  "Dividir PDF": "Split PDF",
  "Separa um PDF em vários: escolha as páginas olhando a prévia (o resto vai para outro arquivo), ou divida por trechos, a cada tantas páginas ou página por página.":
    "Splits one PDF into several: choose pages looking at the preview (the rest goes to another file), or split by ranges, every N pages or page by page.",
  "Extrair páginas": "Extract pages", "Cria um PDF novo só com as páginas que você escolher.":
    "Creates a new PDF with only the pages you choose.",
  "Apagar páginas": "Delete pages", "Tira do PDF as páginas que você não quer.":
    "Removes the pages you don't want from the PDF.",
  "Remover páginas em branco": "Remove blank pages",
  "Acha e tira do PDF as páginas sem nada escrito (comum em arquivos escaneados).":
    "Finds and removes pages with nothing written on them (common in scanned files).",
  "Comparar dois PDFs": "Compare two PDFs",
  "Mostra o que mudou no texto entre duas versões de um documento, num relatório em PDF.":
    "Shows what changed in the text between two versions of a document, in a PDF report.",
  "Organizar páginas": "Organize pages", "Arraste as páginas para mudar a ordem, ou tire as que não quer.":
    "Drag pages to change the order, or remove the ones you don't want.",
  "Girar PDF": "Rotate PDF", "Gira todas as páginas, ou só as que você escolher.":
    "Rotates every page, or only the ones you choose.",
  "Comprimir PDF": "Compress PDF",
  "Diminui o tamanho do arquivo. Simples mantém tudo; Média e Alta transformam as páginas em imagens.":
    "Shrinks the file size. Simple keeps everything; Medium and High turn pages into images.",
  "Reparar PDF": "Repair PDF", "Tenta consertar um PDF que não abre ou dá erro.":
    "Tries to fix a PDF that won't open or errors out.",
  "Imagem para PDF": "Image to PDF",
  "Transforma fotos e imagens (JPG, PNG, WebP...) em um PDF, uma por página.":
    "Turns photos and images (JPG, PNG, WebP...) into a PDF, one per page.",
  "PDF para imagem": "PDF to image", "Salva cada página do PDF como uma imagem (JPG ou PNG).":
    "Saves each PDF page as an image (JPG or PNG).",
  "PDF para Word": "PDF to Word",
  "Transforma o texto do PDF em um documento do Word que você pode editar. Imagens e o desenho exato da página não vão.":
    "Turns the PDF text into an editable Word document. Images and the exact page layout don't come along.",
  "PDF escaneado para Word e Excel": "Scanned PDF to Word and Excel",
  "Lê um PDF escaneado mantendo o layout: colunas de texto na ordem certa e tabelas com as células no lugar. As tabelas também saem numa planilha. Roda no seu aparelho, sem internet.":
    "Reads a scanned PDF keeping the layout: text columns in the right order and tables with cells in place. Tables also come out in a spreadsheet. Runs on your device, no internet needed.",
  "Word para PDF": "Word to PDF",
  "Transforma um documento do Word em PDF. Leva o texto, os títulos, as listas e as tabelas; imagens não entram.":
    "Turns a Word document into a PDF. Text, headings, lists and tables come along; images don't.",
  "PDF para Excel": "PDF to Excel",
  "Pega o texto do PDF e organiza em colunas numa planilha (uma aba por página). Funciona melhor em PDFs de tabelas.":
    "Takes the PDF text and organizes it into spreadsheet columns (one tab per page). Works best on PDFs with tables.",
  "Excel para PDF": "Excel to PDF",
  "Transforma uma planilha (xlsx ou csv) em PDF: cada aba vira uma tabela. Fórmulas saem com o resultado.":
    "Turns a spreadsheet (xlsx or csv) into a PDF: each tab becomes a table. Formulas come out with their results.",
  "Word para Excel": "Word to Excel",
  "Leva as tabelas do Word para uma planilha (uma aba por tabela). Se não houver tabelas, cada parágrafo vira uma linha.":
    "Takes Word tables into a spreadsheet (one tab per table). If there are no tables, each paragraph becomes a row.",
  "Excel para Word": "Excel to Word",
  "Coloca a planilha em um documento do Word: cada aba vira um título e uma tabela.":
    "Puts the spreadsheet into a Word document: each tab becomes a heading and a table.",
  "Assinar PDF": "Sign PDF", "Desenhe ou digite sua assinatura e toque na página onde ela deve ficar.":
    "Draw or type your signature and tap the page where it should go.",
  "Preencher formulário": "Fill in a form",
  "Coloque visto, X, a data de hoje ou um texto em qualquer lugar da página.":
    "Put a checkmark, an X, today's date or text anywhere on the page.",
  "Reconhecer texto (OCR)": "Recognize text (OCR)",
  "Lê o texto de um PDF escaneado: deixa o PDF pesquisável ou tira só o texto. Roda no seu aparelho.":
    "Reads the text of a scanned PDF: makes the PDF searchable or extracts just the text. Runs on your device.",
  "Marca d'água": "Watermark", "Escreve um texto (como CONFIDENCIAL) no meio das páginas.":
    "Writes a text (like CONFIDENTIAL) across the middle of the pages.",
  "Numerar páginas": "Number pages", "Coloca o número em cada página, onde você quiser.":
    "Puts the page number on each page, wherever you want.",
  "Cortar PDF": "Crop PDF", "Corta as bordas das páginas (em porcentagem de cada lado).":
    "Crops the page edges (as a percentage of each side).",
  "Título e autor": "Title and author",
  "Muda o título, o autor e as palavras-chave guardados no PDF.":
    "Changes the title, author and keywords stored in the PDF.",
  "Censurar (tarja preta)": "Redact (black bar)",
  "Esconde de vez o que for sigiloso: arraste sobre o trecho. As páginas viram imagem, então o texto do PDF deixa de ser selecionável.":
    "Permanently hides what's confidential: drag over the passage. Pages become images, so the PDF text is no longer selectable.",
  "Remover metadados": "Remove metadata",
  "Apaga de uma vez autor, programa, datas e outros dados escondidos, inclusive o local das fotos em JPEG.":
    "Wipes author, program, dates and other hidden data at once, including photo location in JPEGs.",
  "Achatar PDF": "Flatten PDF",
  "Junta campos preenchidos, assinaturas e anotações à página, para ninguém mudar ou mover.":
    "Merges filled fields, signatures and annotations into the page, so nobody can change or move them.",
  "Várias páginas por folha": "Multiple pages per sheet",
  "Coloca 2, 4, 6, 9 ou 16 páginas em cada folha A4, para economizar papel.":
    "Puts 2, 4, 6, 9 or 16 pages on each A4 sheet, to save paper.",
  "Proteger com senha": "Password-protect",
  "Coloca uma senha no PDF: quem não tiver a senha não consegue abrir.":
    "Puts a password on the PDF: whoever doesn't have it can't open it.",
  "Desbloquear PDF": "Unlock PDF", "Tira a senha de um PDF (você precisa saber a senha).":
    "Removes a PDF's password (you need to know the password).",

  "Baixando a versão nova…": "Downloading the new version…",
  "Pronto: toque em Instalar na tela do Android que abriu.": "Done: tap Install on the Android screen that opened.",
  "Baixando a versão nova: o Vlop Clean vai fechar, atualizar e abrir de novo sozinho.":
    "Downloading the new version: Vlop Clean will close, update and reopen on its own.",
  "Não consegui atualizar agora.": "I couldn't update right now.",
  // Campos das ferramentas PDF (rótulos e opções)
  "Assunto": "Subject", "Autor": "Author", "Começar a contar em": "Start counting at",
  "Como dividir": "How to split", "Cor": "Color",
  "Cortar em cima (%)": "Crop top (%)", "Cortar embaixo (%)": "Crop bottom (%)",
  "Cortar à direita (%)": "Crop right (%)", "Cortar à esquerda (%)": "Crop left (%)",
  "Formato": "Format", "Força": "Strength", "Girar": "Rotate",
  "Idioma do documento": "Document language",
  "Linha em volta de cada página": "Line around each page", "Margem": "Margin",
  "Nova ordem (se preferir escrever)": "New order (if you prefer to type)",
  "Numerar a partir da página": "Number starting from page",
  "O que colocar": "What to add", "O que esconder": "What to hide",
  "O que vale como em branco": "What counts as blank", "O que você quer": "What you want",
  "Onde": "Where", "Onde assinar": "Where to sign", "Palavras-chave": "Keywords",
  "Permitir copiar o texto": "Allow copying the text", "Permitir editar": "Allow editing",
  "Permitir imprimir": "Allow printing", "Posição": "Position", "Posição do texto": "Text position",
  "Páginas a apagar": "Pages to delete", "Páginas a extrair": "Pages to extract",
  "Páginas para o 1º arquivo (o resto vai para o 2º)": "Pages for the 1st file (the rest goes to the 2nd)",
  "Páginas por arquivo": "Pages per file", "Páginas por folha": "Pages per sheet",
  "Qualidade": "Quality", "Quanto comprimir": "How much to compress",
  "Repita a senha": "Repeat the password", "Senha do PDF": "PDF password",
  "Só estas páginas (vazio = todas)": "Only these pages (empty = all)",
  "Tamanho da página": "Page size", "Texto da marca d'água": "Watermark text",
  "Trechos (um arquivo para cada)": "Ranges (one file for each)", "Título": "Title",
  "90° à direita": "90° right", "90° à esquerda": "90° left",
  "A cada N páginas": "Every N pages", "Alta (216 ppp)": "High (216 dpi)",
  "Alta (menor arquivo)": "High (smallest file)", "Automática": "Automatic",
  "Boa (144 ppp)": "Good (144 dpi)", "Carta": "Letter", "Cinza": "Gray",
  "Deitada": "Landscape", "Do tamanho da imagem": "Same size as the image",
  "Em branco (com pontinhos)": "Blank (with specks)",
  "Em cima, no meio": "Top, center", "Em cima, à direita": "Top, right", "Em cima, à esquerda": "Top, left",
  "Em pé": "Portrait", "Embaixo, no meio": "Bottom, center",
  "Embaixo, à direita": "Bottom, right", "Embaixo, à esquerda": "Bottom, left",
  "Escolher páginas": "Choose pages", "Espanhol": "Spanish", "Forte": "Strong",
  "Inglês": "English", "Média": "Medium", "Na diagonal": "Diagonal", "Nenhuma": "None",
  "Normal (72 ppp)": "Normal (72 dpi)", "PDF pesquisável": "Searchable PDF",
  "Pequena": "Small", "Por trechos": "By ranges", "Preto": "Black",
  "Página 1": "Page 1", "Página 1 de 10": "Page 1 of 10", "Página por página": "Page by page",
  "Quase em branco": "Almost blank", "Simples (sem perder qualidade)": "Simple (no quality loss)",
  "Suave": "Soft", "Só a planilha": "Spreadsheet only", "Só o Word": "Word only",
  "Só o texto (.txt)": "Text only (.txt)", "Só totalmente em branco": "Only completely blank",
  "Vermelho": "Red", "Word e planilha": "Word and spreadsheet",
  "Exemplo: 1-3; 4-6; 7-": "Example: 1-3; 4-6; 7-",
  "Exemplo: 3, 1-2, 5 (as que não aparecem saem do arquivo)": "Example: 3, 1-2, 5 (pages not listed leave the file)",
  "Exemplo: CONFIDENCIAL": "Example: CONFIDENTIAL",
  "Pelo menos 4 caracteres. Guarde bem: não dá para recuperar.": "At least 4 characters. Keep it safe: it cannot be recovered.",
  "Separe por vírgula": "Separate with commas",
  "Toque nas páginas acima ou escreva: 3, 5": "Tap the pages above or type: 3, 5",
  "Não consegui concluir. Tente de novo.": "I couldn't finish. Try again.",
  "Digite a senha abaixo para ver as páginas.": "Type the password below to see the pages.",
  "Não consegui mostrar as páginas, mas a ferramenta continua funcionando.":
    "I couldn't show the pages, but the tool keeps working.",
  "página": "page", "páginas": "pages", "escolhida": "chosen", "escolhidas": "chosen",
  "nenhuma escolhida: vale para todas": "none chosen: applies to all",
  "toque nas que você quer": "tap the ones you want",
  "não é um PDF.": "is not a PDF.", "não é uma imagem.": "is not an image.",
  "não é um documento do Word (.docx).": "is not a Word document (.docx).",
  "não é uma planilha (.xlsx ou .csv).": "is not a spreadsheet (.xlsx or .csv).",
  "é muito grande (mais de": "is too large (over",
  "Escolha pelo menos 2 PDFs para juntar.": "Choose at least 2 PDFs to merge.",
  "O que escanear": "What to scan", "Documento": "Document", "Recibo": "Receipt",
  "Livro": "Book", "Quadro": "Whiteboard", "Cartão ID": "ID card",
  "Colorido": "Color", "A foto como saiu.": "The photo as it came out.",
  "Fundo branco e letras escuras, como um scanner.": "White background and dark letters, like a scanner.",
  "Preto e branco com tons de cinza.": "Black and white with gray tones.",
  "Fundo branco e cores mantidas, bom para quadro branco e desenhos.":
    "White background with colors kept, good for whiteboards and drawings.",
  "Para notinhas e comprovantes: a página fica do tamanho da foto (sem sobrar papel) e o texto é lido para dar nome e permitir busca.":
    "For little receipts and proofs: the page stays photo-sized (no leftover paper) and the text is read to name it and allow search.",
  "Para páginas de livro e caderno: sem recorte automático (a dobra confunde as bordas). Use Cantos se quiser recortar. A curva da página não é desentortada.":
    "For book and notebook pages: no automatic crop (the fold confuses the edges). Use Corners if you want to crop. The page curve is not flattened.",
  "Para quadro branco e desenhos: fundo branco e cores mantidas.":
    "For whiteboards and drawings: white background, colors kept.",
  "Tirar foto da frente": "Take front photo", "Tirar foto do verso": "Take back photo",
  "Tirar outra foto": "Take another photo", "Tirar foto": "Take photo",
  "Frente": "Front", "Verso": "Back", "Cantos": "Corners", "Cantos ✓": "Corners ✓",
  "Não achei as bordas do papel. Toque em Cantos e ajuste.":
    "I couldn't find the paper edges. Tap Corners and adjust.",
  "Recortar as bordas do papel": "Crop the paper edges",
  "Visual das páginas": "Page look", "Tamanho da página do PDF": "PDF page size",
  "Do tamanho da foto": "Same size as the photo", "Nome do arquivo": "File name",
  "Com o texto pesquisável ligado, o nome sai do título lido no papel (se você não mudar aqui).":
    "With searchable text on, the name comes from the title read on the paper (if you don't change it here).",
  "Idioma do texto no papel": "Language of the text on the paper",
  "Vale para o PDF pesquisável e para Extrair texto. Tudo é lido no aparelho.":
    "Applies to the searchable PDF and to Extract text. Everything is read on the device.",
  "Dá para buscar palavras no PDF. Leva alguns segundos a mais.":
    "You can search words in the PDF. Takes a few extra seconds.",
  "Extrair texto das páginas": "Extract text from the pages",
  "Gerar PDF do cartão": "Generate card PDF",
  "Também ficou guardado em Recentes.": "It was also saved in Recent.",
  "Texto extraído": "Extracted text",
  "Confira antes de usar: o leitor pode errar letras em fotos tortas ou com pouca luz. Você pode corrigir aqui mesmo.":
    "Check before using: the reader can get letters wrong in crooked or dim photos. You can fix it right here.",
  "Salvar .txt": "Save .txt", "Apagar mesmo?": "Really delete?",
  // Títulos das demais ferramentas principais (cartões de abertura de cada aba)
  "O que você quer otimizar?": "What do you want to optimize?",
  "Marcar tudo": "Select all", "Desmarcar tudo": "Unselect all",
  "Widget de desempenho": "Performance widget",
  "Pastas do Vlop Clean": "Vlop Clean folders", "Resumo": "Summary",
  "Gigantes parados há mais de 90 dias": "Giants sitting untouched for over 90 days",
  "Prévia: nada foi movido ainda": "Preview: nothing has been moved yet",
  "Prévia: nada foi apagado ainda": "Preview: nothing has been deleted yet",
  "Esconder lista": "Hide list",
  "Estes são os itens marcados:": "These are the marked items:",
  "Armazenamentos": "Storage", "Coleções": "Collections",
  "Pastas onde as regras valem": "Folders where rules apply",
  "Regras prontas": "Ready-made rules", "Suas regras": "Your rules", "Nova regra": "New rule",
  "Editar regra": "Edit rule",
  "Arquivos compactados no aparelho": "Compressed files on this device",
  "Compactar": "Compress",
  "A descompactação está disponível no Vlop Clean para computador.":
    "Extraction is available in Vlop Clean for computer.",
  "Desinstalar apps": "Uninstall apps", "Desinstalar programas": "Uninstall programs",
  "Seu aparelho": "Your device", "Lendo o aparelho…": "Reading the device…",
  "Testes de desempenho": "Performance tests", "Memória RAM": "RAM memory",
  "Discos: desfragmentação inteligente": "Disks: smart defragmentation",
  "Ler de novo": "Read again", "Disponível no computador.": "Available on the computer.",
  "APKs baixados (antes de instalar)": "Downloaded APKs (before installing)",
  "Apps instalados": "Installed apps",
  "Verificação de arquivos suspeitos": "Suspicious file check",
  "Protetor web: esse link é seguro?": "Web protector: is this link safe?",
  "Dicas que protegem de verdade": "Tips that really protect you",
  "Relatório da semana": "Weekly report",
  "Apps da Vetorial Tech": "Vetorial Tech apps",
  "Criar o seu cofre": "Create your vault", "Seu código de recuperação": "Your recovery code",
  "Recuperar o cofre": "Recover the vault", "Cofre trancado": "Vault locked",
  "Editar item": "Edit item", "Novo item": "New item", "Segurança do cofre": "Vault security",
  "(sem nome)": "(no name)",

  // PDFácil web: casca (cabeçalho, ajuda de instalação, sobre, rodapé, título)
  "PDFácil, início": "PDFácil, home",
  "Grátis · Seus arquivos não saem do aparelho": "Free · Your files never leave your device",
  "Colocar na tela inicial": "Add to home screen",
  "No iPhone ou iPad:": "On iPhone or iPad:",
  "toque no botão de compartilhar do Safari (o quadrado com a seta) e escolha":
    "tap Safari's share button (the square with the arrow) and choose",
  "Adicionar à Tela de Início": "Add to Home Screen",
  "No celular Android:": "On an Android phone:",
  "abra o menu do navegador (os três pontinhos) e toque em":
    "open the browser menu (the three dots) and tap",
  "Instalar app": "Install app", "ou": "or",
  "Adicionar à tela inicial": "Add to home screen",
  "No computador:": "On a computer:",
  "no Chrome ou Edge, clique no ícone de instalar no canto direito da barra de endereço.":
    "in Chrome or Edge, click the install icon at the right end of the address bar.",
  "Depois disso o PDFácil abre com um toque, como um aplicativo, e funciona até sem internet.":
    "After that, PDFácil opens with one tap, like an app, and even works offline.",
  "Todas as ferramentas de PDF, Word e Excel. Grátis.": "Every PDF, Word and Excel tool. Free.",
  "Junte, divida, comprima, converta, proteja e edite. Tudo é feito no seu próprio aparelho: nenhum arquivo é enviado para a internet.":
    "Merge, split, compress, convert, protect and edit. Everything is done on your own device: no file is ever uploaded to the internet.",
  "PDFácil é da": "PDFácil is made by",
  ". Quem usa o Vlop Clean no celular ou no Windows já tem estas ferramentas dentro do app.":
    ". If you use Vlop Clean on your phone or on Windows, you already have these tools inside the app.",
  " grátis: PDFácil": " free: PDFácil",
  "PDFácil: juntar, dividir, comprimir e converter PDF, Word e Excel grátis":
    "PDFácil: merge, split, compress and convert PDF, Word and Excel for free",
  "O que é o PDFácil": "What PDFácil is",
  "Uma caixa de ferramentas completa para documentos: juntar, dividir, assinar, preencher formulários, comparar versões, comprimir, girar, numerar, proteger com senha, e converter entre PDF, Word, Excel e imagens. Feita pela Vetorial Tech e sempre gratuita.":
    "A complete toolbox for documents: merge, split, sign, fill in forms, compare versions, compress, rotate, number pages, password-protect, and convert between PDF, Word, Excel and images. Made by Vetorial Tech and always free.",
  "Grátis com o Vetorial ID": "Free with Vetorial ID",
  "Use e baixe à vontade, sem limite. Para baixar, entre com o Vetorial ID (grátis, leva um minuto).":
    "Use and download as much as you want, with no limits. To download, sign in with Vetorial ID (free, takes a minute).",
  "Seus arquivos ficam com você": "Your files stay with you",
  "A conversão acontece no seu celular ou computador. Nada é enviado para um servidor, por isso serve até para documentos pessoais.":
    "Conversion happens on your phone or computer. Nothing is sent to a server, so it works even for personal documents.",
  "Do jeito que você usa": "Works the way you do",
  "Veja as páginas, escolha as que quer, converta entre PDF, Word e Excel e salve ou compartilhe na hora.":
    "Preview the pages, pick the ones you want, convert between PDF, Word and Excel, and save or share right away.",
  "Vira um aplicativo": "Becomes an app",
  "Coloque na tela inicial do celular ou do computador e abra com um toque, até sem internet.":
    "Add it to your phone or computer home screen and open it with one tap, even offline.",
  "Gostou? No app do Vlop Clean tem mais": "Like it? The Vlop Clean app has more",
  "Todas estas ferramentas já vêm dentro do Vlop Clean para Android e Windows, e lá você ainda tem o scanner de papéis (tira foto e vira PDF, com texto pesquisável), o leitor de PDF, Word e Excel com anotações, o limpador do aparelho e o cofre de senhas.":
    "All these tools already come inside Vlop Clean for Android and Windows, and there you also get the paper scanner (take a photo and it becomes a PDF, with searchable text), the PDF, Word and Excel reader with annotations, the device cleaner and the password vault.",
  "Conhecer o Vlop Clean": "Meet Vlop Clean",
  "Conheça a suíte Vetorial Tech": "Meet the Vetorial Tech suite",
  "O PDFácil é só o começo. Experimente os outros apps: o 15 Browser e o Vyntenial também são grátis.":
    "PDFácil is just the beginning. Try the other apps: 15 Browser and Vyntenial are free too.",

  // PDFácil web: portão do Vetorial ID (janela de entrar / limite / erro)
  "A janela do Vetorial ID foi fechada antes de terminar. Toque em Entrar para tentar de novo.":
    "The Vetorial ID window was closed before finishing. Tap Sign in to try again.",
  "Não consegui confirmar o login. Tente de novo.": "I couldn't confirm your sign-in. Try again.",
  "Entre para baixar": "Sign in to download",
  "Quase lá! Seu arquivo está pronto.": "Almost there! Your file is ready.",
  "Entre com o seu": "Sign in with your",
  " ou crie um agora, é grátis e leva um minuto. Assim a gente sabe quem usa o PDFácil e continua melhorando.":
    " or create one now — it's free and takes a minute. That way we know who uses PDFácil and can keep improving it.",
  "Até": "Up to", "Downloads sem limite": "Unlimited downloads", ", de graça": ", for free",
  "Seus arquivos continuam só no seu aparelho": "Your files stay only on your device",
  "Esperando você entrar…": "Waiting for you to sign in…",
  "Entrar ou criar conta grátis": "Sign in or create a free account",
  "Downloads de hoje": "Today's downloads",
  "Eles voltam amanhã. Se você usa o PDFácil no dia a dia, o":
    "They come back tomorrow. If you use PDFácil every day,",
  " tem tudo isso dentro do app, sem limite, e mais ferramentas para o seu celular e computador.":
    " has all of this inside the app, with no limits, plus more tools for your phone and computer.",
  "Não deu para confirmar": "Couldn't confirm",
  "Não consegui confirmar a sua conta": "I couldn't confirm your account",
  "Entendi": "Got it",
  "Não consegui confirmar a sua conta agora. Tente de novo.":
    "I couldn't confirm your account right now. Try again.",
  "Sem internet para confirmar a sua conta. Conecte-se e tente baixar de novo.":
    "No internet connection to confirm your account. Connect and try downloading again.",

  // PDFácil web: carrossel da suíte (aria; textos dos banners vêm de suite.ts e
  // só traduzem se houver entrada — selos/botões genéricos prováveis abaixo)
  "carrossel": "carousel",
  "Banner anterior": "Previous banner", "Próximo banner": "Next banner",
  "Escolher banner": "Choose banner",
  "Grátis": "Free", "Teste grátis": "Free trial",
  "Conhecer": "Learn more", "Baixar grátis": "Download free",
  "Experimentar grátis": "Try it free",
  "Android e Windows": "Android and Windows",
  "Windows e Linux": "Windows and Linux",
  "Android, Windows e Linux": "Android, Windows and Linux",
  "Celular e computador": "Phone and computer",

  // PDFácil web: botão de tema fixo (main.tsx)
  "Trocar para o modo claro": "Switch to light mode",
  "Trocar para o modo escuro": "Switch to dark mode",
  "Modo claro": "Light mode", "Modo escuro": "Dark mode",
};
