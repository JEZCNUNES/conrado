# Agenda de atendimentos — guia de instalação e uso

Tudo aqui é feito **pelo navegador**, sem digitar comandos.

## O que foi adicionado ao site

| Arquivo / pasta | Para que serve |
| :--- | :--- |
| `agenda/index.html` | Página pública da agenda (`/agenda/`), sem login. |
| `recepcao.html` | Área da recepção (`/recepcao`): login, agenda, gestão e artes. Não aparece em nenhum menu. |
| `agendamento.html` | Endereço antigo: agora só leva para `/agenda/`. |
| `agenda/` | Código da agenda (`admin.js`, `public-carousel.js`, `agenda.css`, acesso à API). |
| `agenda/config.js` | Endereço da API. Nada secreto. |
| `agenda/demo/` | Modo demonstração local. **Não enviar ao GitHub.** |
| `supabase/migrations/` | Histórico: estrutura antiga no Supabase (não é mais usada). |
| `assets/especialistas/rosto/` | Fotos recortadas no formato redondo usado nos cards. |
| `abrir-demonstracao-agenda.bat` | Clique duplo para testar no seu computador com dados fictícios. |
| `index.html` | Ganhou a seção **Próximos atendimentos** e o link **Agendamento** no menu (também no blog). |

---

## 1. Onde ficam os dados (Cloudflare)

Desde 01/01/2027 a agenda e o blog não usam mais o Supabase. Tudo fica na conta Cloudflare do administrador:

- **API:** Worker `conrado-blog` (código em `cloudflare/worker.js`).
- **Banco:** D1 `conrado-blog` (tabelas em `cloudflare/schema.sql`): profissionais, dias, logins, artigos e fotos.
- **Endereço da API no site:** `agenda/config.js` e `blog-data.js`. Nenhuma senha ou chave secreta fica no site.

**Bloquear um login:** D1 → conrado-blog → Console: `UPDATE staff_accounts SET is_active = 0 WHERE username = 'nome';`

---

## 3. Publicar no GitHub Pages

Envie os arquivos novos e alterados para o repositório, como você já faz com o site.
**Não envie a pasta `agenda/demo/`** (o `.gitignore` já a exclui se você usar o GitHub Desktop; no envio pelo site do GitHub, simplesmente não arraste essa pasta).

---

## 4. Como a recepção usa

1. Abra **clinicaconradoalmeida.com.br/recepcao** (não aparece em nenhum menu). Salve nos favoritos do computador e do celular da recepção.
2. Entre com **Usuário** e **Senha** (há um botão para mostrar/ocultar a senha).
3. Procure o profissional (pode digitar sem acento: "cecilia", "cardio"…).
4. Toque/clique nos dias do calendário para marcar ou desmarcar. Dá para passar de mês e marcar vários dias.
5. Clique em **Salvar alterações**. Aparece **Agenda atualizada** e o site público atualiza sozinho em até 1 minuto.

**Meio período (manhã ou tarde):** toque em **+ Período** acima do calendário e escolha **Manhã** ou **Tarde**. A partir daí, cada toque marca o dia só naquele turno. Tocar de novo num dia do mesmo turno desmarca; tocar num dia de outro turno troca o turno. Volte para **Dia todo** para marcar dias inteiros. Os dias de meio período aparecem com metade preenchida e a etiqueta MANHÃ/TARDE; no site, com destaque dourado e "Ter · Manhã 08/12".

Detalhes:
- Dias passados ficam visíveis, mas não podem ser alterados.
- Se trocar de profissional sem salvar, o site pergunta: salvar, descartar ou continuar editando.
- Se a internet cair na hora de salvar, as marcações continuam na tela e há o botão **Tentar novamente**.
- Duas recepcionistas podem editar ao mesmo tempo: cada uma grava só o que mudou.
- No computador: setas do teclado andam pelos dias, Espaço/Enter marca, Page Up/Down troca o mês, Ctrl+S salva.

### Agenda completa (aba "Agenda completa")
Mostra a agenda de todos os profissionais exatamente como os pacientes veem no site: filtros (esta semana, próxima, mês, todas), busca, calendário com as fotinhas e a lista. Serve como prévia antes de divulgar.

### Artes de divulgação (aba "Artes")
- Gera stories **1080×1920** no padrão da clínica (fundo claro, logo, "ATENDIMENTOS DA SEMANA", foto, nome, especialidade, ícone e datas).
- Escolha **Um dia**, **Semana** ou **Mês inteiro** e use as setas. Até 6 profissionais por arte; se houver mais, o site divide em várias artes equilibradas (ex.: 13 → 5, 5 e 3). **Baixar todas** entrega um .zip com todas as artes do período.
- **Ordem automática:** primeiro quem atende todos os dias úteis do período (ordem alfabética); depois quem começa na segunda, depois terça…; no mesmo dia, ordem alfabética. Use **↑ ↓** para mudar e **Voltar para a ordem automática** para desfazer.
- Datas com o dia da semana em cima: "QUA / 09/12", "SEG E QUA / 07/12 e 09/12", "TER A QUI / 08/12 a 10/12", "TODOS OS DIAS", com "À TARDE"/"PELA MANHÃ" quando for meio período.
- O ícone é escolhido pela especialidade; dá para trocar na lista "Ordem na arte" (fica lembrado neste navegador).
- O título pode ser editado. Botões **Baixar** (PNG) e, no celular, **Compartilhar** (manda direto para Instagram/WhatsApp).

### No site: escolher a data
Na janela do profissional, o paciente toca numa data: ela fica marcada, as outras ficam apagadas e o botão vira "Agendar 09/12 pelo WhatsApp", já com a mensagem pronta com essa data. Tocar de novo desmarca.

### Gestão de profissionais (aba "Profissionais")
- **+ Adicionar profissional**, **Editar** e **Apagar profissional**.
- **Foto**: em Editar → *Escolher foto* (JPG, PNG ou WebP). O site recorta em quadrado e envia para a Cloudflare. *Remover foto* volta para as iniciais.
- **Ativo**: desmarque para tirar o profissional da agenda e do site sem apagar nada.
- **Dados internos** (só quem faz login vê): telefone do profissional, observações e as **clínicas onde ele pede exames**, com nome, exames, telefone e endereço.
- Na agenda, o botão **Dados do profissional** mostra tudo isso com botões **Ligar**, **WhatsApp** e **Ver no mapa**.


---

## 5. Testar no seu computador sem mexer nos dados reais

Dê **clique duplo** em `abrir-demonstracao-agenda.bat`. Abrem duas abas:
- **Agendamento**: use o login de demonstração.
- **Página inicial**, na seção *Próximos atendimentos*: marque e salve dias na outra aba e veja os cards aparecerem e sumirem.

Os dados da demonstração são fictícios e ficam só naquele navegador. Esse modo funciona apenas no endereço `localhost`; no site publicado, ele não existe.

---

## 6. Segurança (o que o banco garante)

- Só contas cadastradas em `staff_accounts`, ativas e com senha criada, conseguem gravar. A API confere a permissão em cada pedido.
- Senhas ficam embaralhadas (hash) no banco e há limite de tentativas: 8 a cada 15 minutos por aparelho e 15 por hora em cada login.
- O público lê apenas o necessário para o carrossel: nome, especialidade, foto e datas de hoje em diante. Dados internos e clínicas de exames não são públicos.
- Cada profissional tem no máximo um registro por data (chave única). Repetir o salvamento não duplica.
- O "dia de hoje" segue o fuso de **America/Sao_Paulo**, e as datas são dias de calendário, sem deslocamento de fuso.

## Endereços

- Página pública da agenda: `clinicaconradoalmeida.com.br/agenda/` (é para onde o menu "Agenda" leva).
- Área da recepção: `clinicaconradoalmeida.com.br/recepcao` (fora dos menus e do Google).
- Os menus usam endereços sem ".html" (`/blog`, `/agenda/`).

A proteção da área da recepção é o login (usuário e senha) e as regras do banco: sem a senha, ninguém consegue alterar nada.
