# Plataforma PASEP

Apuração mensal da contribuição para o PASEP do Município de Corumbá/MS (Lei 9.715/1998).
A plataforma lê os PDFs dos relatórios, faz a apuração e confere o DAF com a receita
contabilizada. Também emite a memória de cálculo, o demonstrativo anual e a memória do
IPI-Exportação, com assinatura por hash ou, no site com a nuvem, com o login de cada signatário, e
monta o processo de arquivamento do mês com a CI no timbrado.

**Endereço:** https://camposfabiano1981-hue.github.io/plataforma-pasep/

- Site estático no GitHub Pages. Pode ser instalado como aplicativo (Chrome/Edge: ícone de
  instalar na barra de endereço) e abre sem internet.
- Login com conta Google ou com link de acesso enviado ao e-mail (para quem não tem conta
  Google). Os dados ficam no Cloud Firestore de um projeto Firebase só do PASEP e aparecem
  atualizados em todos os computadores.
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
     reconstitui o bruto a partir do crédito (crédito ÷ 0,792, acertado ao centavo: o
     FUNDEB de 20% e o PASEP de 1% são arredondados um de cada vez, então vale o bruto
     que deixa exatamente aquele crédito, ou o da memória ou do Portal da Transparência
     quando ele confere com o crédito).
   - *Repasse de IPI-Exportação* (Transparência MS): preenche a memória do IPI. Aceita a tela
     do IPI-Exportação com os meses do exercício ou a tela **Repasses aos municípios** de um só
     mês (vale a linha REPASSE DE IPI EXPORTAÇÃO; o mês vem do "Período de Repasse"). Se o
     relatório for de outro município ou de outro exercício, as linhas vêm desmarcadas.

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
   - Ao lado do código de verificação vai um **QR code**. No site com a nuvem, o QR code abre a
     página pública de conferência (`verificar.html`), sem login: veja **Conferência pública
     por QR code**, abaixo. Sem a nuvem, o QR code traz só o código.
   - **Conferir código**, na mesma aba, diz se um código bate com os dados atuais. O código pode
     ser digitado ou lido do QR code: pela câmera (**Ler QR code com a câmera**) ou de um PDF ou
     foto (**Ler QR code de arquivo**; num processo, lê todos os documentos com código). Se um valor
     mudar depois da emissão, o código deixa de conferir com os dados atuais. Na nuvem, a
     plataforma também consulta o registro da emissão: o documento antigo confere com o registro,
     com o aviso de que há emissão posterior.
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
   o PDF sai "em instrução", sem despacho e termo, a menos que se marque **Arquivar com
   ressalva** (abaixo da lista de conferência) e se escreva a justificativa (de 10 a 400
   caracteres). Aí o processo sai com o despacho e termo: o despacho encaminha os autos ao arquivo
   "com ressalva quanto à pendência apontada na lista de conferência (fls. …), pelo seguinte
   motivo: …", a lista de conferência traz a justificativa e a capa mostra "Arquivado com
   ressalva". A ressalva entra no conteúdo assinado e na conferência pública. O número da CI, o
   número do processo, a data de autuação, a data de pagamento e a ressalva ficam salvos no mês.
   Os anexos não são salvos.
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
2. **Authentication** › **Método de login** › ative o **Google**. Para quem não tem conta
   Google, ative também **E-mail/senha** e, dentro dele, **Link do e-mail (login sem senha)**.
   No plano gratuito, o Firebase envia até 5 e-mails de link por dia (o projeto inteiro). Como o
   login fica guardado no navegador, cada pessoa precisa do link só na primeira vez em cada
   navegador, ou depois de tocar em **Sair**.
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
   todos os computadores. Ele não é senha: o acesso depende do login e das regras.
   Também dá para colar na tela de abertura da plataforma, mas aí vale só naquele navegador.

### 3. Regras de acesso
1. No primeiro login, a plataforma mostra **Liberar o acesso no Firestore**.
2. Informe os e-mails de quem pode usar (um por linha) e clique em **Copiar regras**. Cada
   pessoa entra com a conta Google ou com o link de acesso enviado a esse e-mail.
3. No console, abra **Firestore Database › Regras**, cole e clique em **Publicar**.

Para incluir ou tirar alguém depois: **Parâmetros › Nuvem › Regras de acesso**. O arquivo
`firestore.rules` é só um modelo, com e-mails e nome fictícios.

As regras geradas fazem três coisas:
- **Equipe**: só os e-mails da lista, com login verificado (conta Google ou link no e-mail),
  leem e gravam as apurações,
  o timbrado e os registros das emissões.
- **Assinatura com login**: só as contas de quem assina criam assinaturas: a de quem assina a CI
  (**Parâmetros › Comunicação interna**) e as do responsável pela apuração e do contador
  responsável (**Parâmetros › Assinaturas dos relatórios**), cada uma sempre com o próprio nome,
  o método de login do token (conta Google ou link no e-mail) e a hora do servidor.
  Ninguém altera nem apaga uma assinatura, nem a própria pessoa, nem a equipe. Quem assina
  entra na equipe automaticamente, para ler a apuração que assina.
- **Conferência pública**: qualquer pessoa lê um registro, ou uma assinatura, pelo código exato,
  sem poder listar os demais.

Republique as regras sempre que mudar a lista de e-mails ou o nome ou o e-mail de quem assina
(CI, apuração ou contador). A plataforma confere, sem login, se as regras publicadas já protegem a assinatura com login e
avisa em **Parâmetros › Comunicação interna** e na aba **Processo** quando não protegem.

### 4. Conferência pública por QR code
A página `verificar.html` confere, sem login, os relatórios e as CIs emitidos pelo site com a
nuvem. Para ela funcionar:
1. Em `js/nuvem-config.js`, `conferencia` traz o endereço público da página (já preenchido).
2. Publique as regras de acesso de novo (**Parâmetros › Nuvem › Regras de acesso › Copiar
   regras** e, no console, **Publicar**). As regras atuais trazem um bloco que deixa qualquer
   pessoa ler um registro pelo código exato, sem poder listar os demais. Enquanto esse bloco não
   for publicado, a página mostra "Conferência pública ainda não liberada".

Cada emissão (PDF, impressão, HTML, processo e CI) grava o registro com o conteúdo exato do
documento e as assinaturas. A página refaz o SHA-256 do conteúdo e de cada assinatura e mostra o
documento para comparar com o papel. Quando o mesmo documento é emitido de novo com outro
conteúdo, o registro anterior fica marcado como substituído, com o link para o novo. A prévia da
CI (**Parâmetros › Baixar CI para conferir**) não é registrada, nem a CI que ainda aguarda a
assinatura com login. No documento assinado com login (CI, memória de cálculo, demonstrativo,
memória do IPI, lista de conferência, despacho e termo), a página mostra quando e por quem ele foi
assinado. Se o registro indicar assinatura com login e faltar alguma, a página mostra
"Assinatura não confirmada". Digitado o código da assinatura de um signatário, a página abre o
documento que ele assinou.

### 5. Dados
**Importar PDF** › solte a planilha `PASEP_PMC_v3.xlsx` ou restaure um backup (.json) em
**Parâmetros › Dados**.

### 6. Assinaturas e CI
Em **Parâmetros**:
- **Assinaturas dos relatórios**: nome, CRC e e-mail (login) do responsável pela apuração e do
  contador responsável. Com o e-mail em branco, os relatórios e o processo saem com a assinatura
  eletrônica por hash. Preenchido, no site com a nuvem, a própria pessoa assina com o login
  dela (veja "Assinatura dos relatórios e do processo com login", abaixo).
- **Comunicação interna (CI)**: quem assina, cargo e ato de designação (padrão: Gerente de
  Contabilidade); De, Para e vocativo são opcionais. A CI sai com o código de verificação e o QR
  code, que o **Conferir código** e a página pública reconhecem.
- **E-mail de quem assina (login)**: em branco, a CI sai com a assinatura eletrônica por
  hash SHA-256, como na versão em arquivo único. Preenchido, no site com a nuvem, a CI passa a
  exigir que a própria pessoa assine com o login dela (veja abaixo). Depois de preencher,
  publique as regras de acesso de novo.

#### Assinatura da CI com login
1. Quem prepara o processo junta as peças na aba **Processo** e toca em **Pedir assinatura**, na
   peça 2. O pedido guarda os anexos que a CI vai citar.
2. Quem assina entra na plataforma com a conta Google ou, sem conta Google, com o link de
   acesso: em **Sem conta Google**, digita o e-mail e toca em **Enviar link de acesso**, abre o
   e-mail no mesmo computador e navegador e toca no link. Aberto em outro navegador, a
   plataforma pede o e-mail de novo, como exige o Firebase. Ela vê o aviso "CI aguardando a sua
   assinatura" e o alerta no **Painel**. Na aba **Processo**, **Baixar só a CI** mostra a CI que
   vai assinar. **Assinar** abre a confirmação, com os valores e os anexos citados.
3. A assinatura fica em `pasep/{ente}/assinaturas/{código}`, com a hora do servidor, e a CI vai
   para a conferência pública. Quem prepara o processo vê a CI assinada na hora, sem recarregar.

Enquanto não houver a assinatura, a CI sai com "Aguardando a assinatura eletrônica…". Essa via
não vai para a conferência pública, e o processo fica em instrução. A CI assinada traz "Assinado
eletronicamente por …, com login na conta Google (ou com login por link enviado ao e-mail), em
… às …". O método de login vem do token e é conferido pelas regras. Se a CI mudar depois da
assinatura, a peça 2, a lista de conferência e o **Painel** avisam que é preciso assinar de novo.
Pode ser outro valor, outro número, outro texto, outro signatário ou outros anexos. A versão em
arquivo único e o modo **Usar só neste navegador** continuam com a assinatura por hash.

#### Assinatura dos relatórios e do processo com login
Com o e-mail do responsável pela apuração ou do contador responsável preenchido (e as regras
publicadas de novo), cada um assina com o próprio login, como na CI:
1. **Memória de cálculo, demonstrativo anual e memória do IPI**: na aba **Relatórios**, a faixa
   acima do relatório mostra a situação de cada signatário; quem assina vê **Assinar com o meu
   login**. A memória de cálculo também pode ser assinada na peça 3 da aba **Processo**. Quem
   assina recebe o aviso ao entrar, e o **Painel** mostra as memórias com processo em andamento
   que aguardam assinatura. Se a mesma pessoa for responsável pela apuração e contador
   responsável, um clique assina os dois papéis (o botão mostra "2 papéis"). O botão só aparece
   para quem entra com o e-mail do papel: a faixa mostra com qual login cada papel pendente
   precisa ser assinado, e **Parâmetros** avisa se o mesmo nome estiver com e-mails diferentes
   nos dois papéis.
2. **Lista de conferência** (contador) e **despacho e termo de arquivamento** (os dois): são
   assinados quando a própria pessoa gera o processo. **Gerar processo** pergunta **Assinar e
   gerar** ou **Gerar sem assinar**. A memória de cálculo, se ainda faltar a assinatura dela, é
   assinada antes, e só então a lista é conferida. As peças são juntadas no navegador de quem
   gera, então quem assina junta as peças antes de gerar.
3. Cada assinatura fica em `pasep/{ente}/assinaturas/{código da assinatura}`, com o código do
   documento, o papel e o CRC. O documento vai para a conferência pública.

O relatório assinado traz, sob o nome de cada signatário, "Assinado eletronicamente por …, com
login na conta Google (ou com login por link enviado ao e-mail), em … às …" e o código da
assinatura. Enquanto faltar, sai "Aguardando a assinatura eletrônica de …". A lista e o termo
trazem as mesmas linhas no rodapé, com o código do documento e o QR code. A data do "Conferido em",
do despacho (contador) e do termo (a última assinatura) vem da assinatura. A altura do rodapé não
muda com a assinatura, então a contagem de folhas do processo é a mesma assinado ou não. Se o
relatório mudar depois da assinatura (outro valor, outro nome ou outro CRC), a faixa, a peça 3, a
lista de conferência e o **Painel** avisam que é preciso assinar de novo.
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
  **Conferir código** refazer o hash, e o pedido de assinatura com login (quem pediu e quando).
- **Assinaturas com login.** Ficam em `pasep/{ente}/assinaturas/{código}`: nome, cargo, ato,
  data da CI, anexos citados (na CI) ou código do documento, papel e CRC (nos relatórios e no
  processo), a identificação da conta (uid, sem o e-mail) e a hora do servidor.
  Só a conta de quem assina cria; ninguém altera nem apaga. A equipe acompanha as do exercício;
  qualquer pessoa lê uma pelo código.
- **Conferência pública.** Cada documento emitido fica em `pasep/{ente}/autenticidade/{código}`:
  o conteúdo exato, as assinaturas, a data da emissão e, se for o caso, a emissão que o substituiu.
  Qualquer pessoa com o código lê esse registro. O e-mail de quem emitiu fica à parte, em
  `pasep/{ente}/emissoes/{código}`, visível só para a equipe. O exercício guarda o código da
  última emissão de cada documento.
- **Backup.** Baixe o backup (.json) ao fechar cada mês: é a cópia do exercício fora da nuvem.

## Versão em arquivo único (sem internet e sem Firebase)

```bash
node tools/build.mjs
```

O comando gera `dist/Plataforma_PASEP.html` (cerca de 4,8 MB). Esse arquivo traz as
bibliotecas e a fonte embutidas e abre com duplo clique. Ele guarda os dados só no
navegador e não usa a nuvem; o QR code dos documentos traz só o código.

## Estrutura

| Arquivo | Conteúdo |
|---|---|
| `index.html` | a plataforma (HTML, CSS e JavaScript) |
| `js/nuvem.js` | login (Google ou link no e-mail), regras e banco Firestore |
| `js/nuvem-config.js` | `firebaseConfig` do projeto, nome do ente e endereço da página de conferência |
| `verificar.html`, `js/verificar.js` | página pública de conferência pelo QR code |
| `sw.js`, `manifest.webmanifest`, `icones/` | aplicativo instalável e uso sem internet |
| `vendor/` | pdf.js 3.11.174, ExcelJS 4.4.0, jsPDF 2.5.1 + AutoTable 3.8.2, pdf-lib 1.17.1 (monta o processo), qrcode-generator 1.4.4 (MIT, gera o QR code), jsQR 1.4.0 (Apache-2.0, lê o QR code) e a fonte Schibsted Grotesk |
| `firestore.rules` | modelo das regras de acesso |
| `tools/build.mjs` | monta a versão em arquivo único |

Ao publicar uma alteração, mude `VERSAO` em `sw.js`. Assim os computadores que já abriram
a plataforma baixam a versão nova.
