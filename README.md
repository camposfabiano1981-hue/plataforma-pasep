# Plataforma PASEP

Apuração mensal da contribuição para o PASEP do Município de Corumbá/MS (Lei 9.715/1998).
A plataforma lê os PDFs dos relatórios, faz a apuração e confere o DAF com a receita
contabilizada. Também emite a memória de cálculo, o demonstrativo anual e a memória do
IPI-Exportação, com assinatura por hash, e monta o processo de arquivamento do mês com a CI no
timbrado.

**Endereço:** https://camposfabiano1981-hue.github.io/plataforma-pasep/

- Site estático no GitHub Pages. Pode ser instalado como aplicativo (Chrome/Edge: ícone de
  instalar na barra de endereço) e abre sem internet.
- Login com conta Google. Os dados ficam no Cloud Firestore de um projeto Firebase só do
  PASEP e aparecem atualizados em todos os computadores.
- Os PDFs são lidos no próprio navegador e **não** são enviados a nenhum servidor. Só os
  valores lançados vão para a nuvem.
- Este repositório é público, mas não contém as apurações do município: elas ficam só no
  Firestore, protegidas pelas regras de acesso (lista de e-mails). O código traz apenas dados
  institucionais: o timbrado padrão da CI e quem assina a CI.

## Como usar

1. **Importar PDF**: solte de uma vez os três relatórios do mês.
   - *Comparativo da Receita Prevista/Arrecadada* (SCPI): preenche A1, A2, B1, B2 e B3
     com a coluna **PERÍODO** (arrecadado no mês).
   - *Demonstrativo de Distribuição da Arrecadação* (DAF/BB): preenche as retenções de
     PASEP por fundo e parcela. O DAF credita o IPI-Exportação líquido; a plataforma
     reconstitui o bruto (crédito ÷ 0,792).
   - *Repasse de IPI-Exportação* (Transparência MS): preenche a memória do IPI.

   Confira cada quadro e clique em **Lançar todos**. A planilha `PASEP_PMC_v3.xlsx` também
   pode ser importada aqui (carrega o exercício inteiro).
2. **Apuração mensal**: C = (A1 + A2) − (B1 + B2 + B3); D = C × 1%; a recolher = D − E
   (E = retenções do DAF/STN). DARF código 0885, vencimento no dia 25, antecipado se não
   for dia útil.
   - O quadro **Conferência — DAF × receita contabilizada** mostra se cada transferência
     (FPM, ITR, CFEM, FEP, LC 176, ICMS, IPI-Exp., FUNDEB) foi contabilizada pelo valor bruto.
   - Mostra também se a dedução do FUNDEB bate com as retenções.
3. **Relatórios**: memória de cálculo do mês, demonstrativo anual e memória do
   IPI-Exportação. Cada um pode ser impresso, baixado em PDF ou baixado em HTML.
   - Saem com nome, CRC e função do responsável pela apuração e do contador responsável
     (**Parâmetros › Assinaturas dos relatórios**). Cada assinatura traz um hash SHA-256, e o
     relatório traz o código de verificação do documento (o início dele vai no rodapé de cada página).
   - **Conferir código**, na mesma aba, diz se um código impresso bate com os dados atuais. Se
     um valor mudar depois da impressão, o código deixa de conferir.
   - O hash comprova a integridade do conteúdo, mas não é assinatura com certificado digital:
     para isso, assine o PDF no assinador gov.br ou com certificado ICP-Brasil.
4. **Processo**: monta num único PDF o processo de arquivamento de uma competência, com as
   folhas numeradas e campo de rubrica (carimbo "PROC. Nº / FLS." em todas as páginas):
   1. capa e índice;
   2. comunicação interna (CI) no timbrado;
   3. memória de cálculo;
   4. Comparativo da Receita, DAF e repasse do IPI-Exportação;
   5. DARF e recibo da declaração à Receita Federal (PDF, JPG ou PNG);
   6. lista de conferência;
   7. despacho e termo de arquivamento.

   Solte os PDFs de uma vez: cada um é reconhecido e juntado na peça certa. A lista de
   conferência confere os relatórios com a apuração (TOTAL do Comparativo, contas, retenções do
   DAF, IPI nas quatro fontes, DARF = D − E, vencimento, pagamento e recibo). Com pendências,
   o PDF sai "em instrução", sem despacho e termo. O número da CI, o número do processo, a data
   de autuação e a data de pagamento ficam salvos no mês. Os anexos não são salvos.
5. **Painel**: exporta a planilha Excel (mesmo formato da PASEP_PMC_v3, com fórmulas) e
   baixa o backup (.json).

## Configuração (uma vez)

### 1. GitHub Pages
Em **Settings › Pages** do repositório:
- **Source:** Deploy from a branch;
- **Branch:** `main`, pasta `/ (root)`;
- clique em **Save**.

### 2. Projeto Firebase (plano gratuito Spark)
1. https://console.firebase.google.com/ › **Adicionar projeto** (ex.: `pasep-corumba`),
   sem Google Analytics.
2. **Authentication** › **Método de login** › ative o **Google**.
3. **Authentication** › **Configurações** › **Domínios autorizados** › adicione
   `camposfabiano1981-hue.github.io`.
4. **Firestore Database** › **Criar banco de dados**:
   - edição Standard;
   - local `southamerica-east1` (São Paulo);
   - modo de produção.
5. **Configurações do projeto** › **Geral** › **Seus aplicativos**:
   - toque em `</>` (Web) e registre o app;
   - copie o objeto `firebaseConfig`.
6. Cole o `firebaseConfig` em `js/nuvem-config.js` e publique (commit). Assim vale para
   todos os computadores. Ele não é senha: o acesso depende do login Google e das regras.
   Também dá para colar na tela de abertura da plataforma, mas aí vale só naquele navegador.

### 3. Regras de acesso
1. No primeiro login, a plataforma mostra **Liberar o acesso no Firestore**.
2. Informe os e-mails Google de quem pode usar (um por linha) e clique em **Copiar regras**.
3. No console, abra **Firestore Database › Regras**, cole e clique em **Publicar**.

Para incluir ou tirar alguém depois: **Parâmetros › Nuvem › Regras de acesso**. O arquivo
`firestore.rules` é só um modelo, com um e-mail fictício.

### 4. Dados
**Importar PDF** › solte a planilha `PASEP_PMC_v3.xlsx` ou restaure um backup (.json) em
**Parâmetros › Dados**.

### 5. Assinaturas e CI
Em **Parâmetros**:
- **Assinaturas dos relatórios**: nome e CRC do responsável pela apuração e do contador
  responsável.
- **Comunicação interna (CI)**: quem assina, cargo e ato de designação (padrão: Gerente de
  Contabilidade); De, Para e vocativo são opcionais. A CI sai com a assinatura eletrônica de quem
  assina (hash SHA-256) e o código de verificação da CI, que o **Conferir código** reconhece.
- **Timbrado**: a CI já sai no timbrado padrão (cabeçalho e rodapé do `Timbrado.docx` da
  SEPLAN · Superintendência de Finanças · Setor de Contabilidade, embutidos no `index.html`).
  Para usar outro, carregue o `.docx`: a plataforma usa o cabeçalho e o rodapé dele (imagens,
  textos, linhas e número de página). **Voltar ao timbrado padrão** desfaz a troca.

## Onde ficam os dados

- **Na nuvem.** Cada exercício é um documento do Firestore em
  `pasep/{ente}/exercicios/{ano}`. Sem internet, as alterações ficam no aparelho e são
  enviadas quando a conexão volta. Se duas pessoas alterarem o mesmo exercício ao mesmo
  tempo, vale a última gravação.
- **Só no navegador.** Em vez de conectar, é possível escolher **Usar só neste navegador**.
  Os dados ficam só naquele computador. Ao conectar depois (**Parâmetros › Nuvem**), os
  exercícios que ainda não existirem na nuvem são enviados.
- **Timbrado da CI.** O padrão vem no código. Um timbrado carregado fica em
  `pasep/{ente}/config/timbrado` (mesmas regras de acesso) e numa cópia no navegador; no modo
  só no navegador, apenas no navegador.
- **CI emitida.** O mês guarda a data e os anexos citados na última CI emitida, para o
  **Conferir código** refazer o hash.
- **Backup.** Baixe o backup (.json) ao fechar cada mês: é a cópia do exercício fora da nuvem.

## Versão em arquivo único (sem internet e sem Firebase)

```bash
node tools/build.mjs
```

O comando gera `dist/Plataforma_PASEP.html` (cerca de 4,5 MB). Esse arquivo traz as
bibliotecas e a fonte embutidas e abre com duplo clique. Ele guarda os dados só no
navegador e não usa a nuvem.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | a plataforma (HTML, CSS e JavaScript) |
| `js/nuvem.js` | login Google, regras e banco Firestore |
| `js/nuvem-config.js` | `firebaseConfig` do projeto e nome do ente |
| `sw.js`, `manifest.webmanifest`, `icones/` | aplicativo instalável e uso sem internet |
| `vendor/` | pdf.js 3.11.174, ExcelJS 4.4.0, jsPDF 2.5.1 + AutoTable 3.8.2, pdf-lib 1.17.1 (monta o processo) e a fonte Schibsted Grotesk |
| `firestore.rules` | modelo das regras de acesso |
| `tools/build.mjs` | monta a versão em arquivo único |

Ao publicar uma alteração, mude `VERSAO` em `sw.js`. Assim os computadores que já abriram
a plataforma baixam a versão nova.
