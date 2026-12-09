# Novo Testamento · Bíblia Católica (app para navegador)

Aplicativo web (PWA) com o **Novo Testamento da Bíblia Católica**, organizado
como a Igreja organiza, com **plano de leitura cronológico** e **lembrete
diário** no horário que você escolher.

## O que o app faz

- **Os 27 livros na ordem e na divisão católica**
  - Evangelhos: Mateus, Marcos, Lucas, João
  - Livro histórico: Atos dos Apóstolos
  - Cartas de São Paulo: Romanos … Filêmon (13)
  - Carta aos Hebreus
  - Cartas Católicas: Tiago, 1–2 Pedro, 1–3 João, Judas
  - Livro profético: Apocalipse
- **Menu por livro → capítulos → versículos**: grade de capítulos, botão
  "Ir ao versículo", versículos numerados, seleção para copiar ou partilhar,
  e links diretos como `#ler-jo-3-16`.
- **Plano cronológico** (260 capítulos, de 1 a 5 capítulos por dia):
  1. A vida de Cristo: Mt, Mc, Lc, Jo
  2. O nascimento da Igreja: At 1–15, Tiago
  3. A segunda viagem de Paulo: At 16–18, 1–2 Tessalonicenses
  4. A terceira viagem: At 19–20, Gálatas, 1–2 Coríntios, Romanos
  5. Paulo prisioneiro: At 21–28, Efésios, Filipenses, Colossenses, Filêmon
  6. Os últimos anos dos Apóstolos: 1 Timóteo, Tito, 1 Pedro, Hebreus, 2 Timóteo, 2 Pedro, Judas
  7. Os escritos de São João: 1–3 João, Apocalipse

  A Igreja não prescreve um único roteiro cronológico oficial. Este plano segue
  a leitura da Bíblia pela História da Salvação, como na tradição católica:
  primeiro os Evangelhos, depois os Atos dos Apóstolos, com cada carta lida no
  momento em que a tradição diz que ela foi escrita.
- **Lembrete diário** com o livro, o capítulo e os versículos sugeridos, por
  exemplo: *"Leitura de hoje · Dia 34 de 260 — Lucas 6, 1-49"*.
- Busca por palavra ou referência (`Lc 15,11`), progresso de leitura,
  tema claro e escuro, tamanho da letra, e uso **sem internet** depois do
  primeiro acesso.

## Como os lembretes funcionam

Um site no navegador não consegue "acordar sozinho" num horário exato. Por
isso o app usa todos os recursos que o aparelho tiver:

| Recurso | Quando funciona |
|---|---|
| Timer local | Com o app aberto ou em segundo plano numa aba |
| Sincronização periódica | Chrome/Edge no Android ou computador, com o app instalado (horário aproximado) |
| Notification Triggers | Navegadores que oferecem agendamento local |
| **Web Push pelo servidor incluído** | **Horário exato, com o app fechado**, inclusive no iPhone (iOS 16.4+, app adicionado à Tela de Início) |
| **Calendário `.ics`** | **Qualquer celular**: importa um evento por dia, com alarme e a leitura do dia |

Se você publicar o app só como site estático (por exemplo, no GitHub Pages), use
o botão **"Baixar calendário (.ics)"** na aba *Lembrete*: é a forma mais
garantida de receber o aviso todos os dias.

## Como usar

### Opção 1: site estático (GitHub Pages)

O workflow `.github/workflows/pages.yml` publica a pasta `public/` quando houver
push em `main`. No repositório, ative em *Settings › Pages › Source: GitHub
Actions*. O app ficará em `https://<usuário>.github.io/<repositório>/`.

Qualquer hospedagem estática com HTTPS também funciona: basta servir a pasta
`public/`.

### Opção 2: com o servidor de notificações (lembrete no horário exato)

```bash
cd server
npm install
npm start            # http://localhost:8080
```

O servidor hospeda o app, gera as chaves VAPID na primeira execução (em
`server/dados/`) e envia o push diário no fuso horário de cada aparelho. Em
produção ele precisa de HTTPS (por exemplo, atrás de um proxy ou em serviços
como Render, Railway ou Fly.io). Variáveis opcionais: `PORT`, `DADOS_DIR`,
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` (`mailto:` de
contato).

### Instalar no celular

- **Android (Chrome)**: menu ⋮ › *Instalar app* / *Adicionar à tela inicial*.
- **iPhone (Safari)**: Compartilhar › *Adicionar à Tela de Início*. Abra pelo
  ícone e ative o lembrete na aba *Lembrete*.

## Texto bíblico

Tradução católica do **Pe. Antônio Pereira de Figueiredo** (1725–1797), feita a
partir da Vulgata latina e em domínio público, conforme a edição brasileira de
1950, com a grafia da época. Os arquivos em `public/data/nt/` (um por livro, em `NT_DADOS[id].capitulos[c][v]`,
) foram montados a partir de digitalizações públicas desta
tradução. As fontes foram cruzadas versículo a versículo e os versículos
danificados pela digitalização foram corrigidos à mão (veja `tools/`).

## Estrutura

```
public/            app (HTML, CSS e JS puros, sem etapa de build)
  index.html
  js/plano.js        livros, agrupamento católico e plano cronológico
  js/app.js          telas e navegação
  js/lembretes.js    notificações, push e exportação .ics
  js/armazenamento.js  IndexedDB (compartilhado com o service worker)
  sw.js              offline e notificações
  data/nt/*.js       texto do Novo Testamento (um arquivo por livro)
server/            servidor opcional de Web Push (Node.js)
tools/             correções aplicadas ao texto digitalizado
```
