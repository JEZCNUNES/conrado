# Agenda de atendimentos — guia de instalação e uso

Tudo aqui é feito **pelo navegador**, sem digitar comandos.

## O que foi adicionado ao site

| Arquivo / pasta | Para que serve |
| :--- | :--- |
| `agenda/index.html` | Página pública da agenda (`/agenda/`), sem login. |
| `recepcao-….html` | Área da recepção (endereço secreto, enviado à parte): login, agenda, gestão e artes. |
| `agendamento.html` | Endereço antigo: agora só leva para `/agenda/`. |
| `agenda/` | Código da agenda (`admin.js`, `public-carousel.js`, `agenda.css`, acesso ao Supabase). |
| `agenda/config.js` | Endereço do Supabase e chave **pública**. Nada secreto. |
| `supabase/migrations/` | Os dois arquivos SQL que criam as tabelas, as permissões e os 30 profissionais. |
| `assets/especialistas/rosto/` | Fotos recortadas no formato redondo usado nos cards. |
| `index.html` | Ganhou a seção **Próximos atendimentos** e o link **Agendamento** no menu (também no blog). |

---

## 1. Preparar o Supabase (uma vez só)

Entre em <https://supabase.com/dashboard> e abra o projeto da clínica.

1. Menu da esquerda → **SQL Editor** → **New query**.
2. Abra o arquivo **agenda-supabase-completo.sql** (enviado à parte, fora do GitHub) no Bloco de Notas, copie tudo, cole no Supabase e clique em **Run**.

Pronto: isso cria as tabelas, os 30 profissionais e o login da recepção (**usuário `admin`**, com a senha escrita na última linha do arquivo). Não precisa criar conta nem e-mail.
Pode rodar o arquivo de novo sem estragar nada nem duplicar profissionais.

**Trocar a senha do admin** (ou criar outro login, ex.: `recepcao2`): no SQL Editor, rode

```sql
select public.agenda_create_staff('admin', 'nova-senha', false);
```

**Bloquear um login:** **Table Editor → staff_accounts** → desmarque `is_active`.

**Recomendado (opcional):** **Authentication → Sign In / Providers** → desligue **Allow new users to sign up**. Mesmo ligado, quem criar conta sozinho não consegue mexer na agenda; desligar só deixa tudo mais fechado.

### Conferir o tempo real
**Database → Publications → supabase_realtime**: as tabelas `professional_attendance_days` e `professionals` devem estar ligadas. A migração já faz isso; é só conferir.

---

## 2. Configuração do site ("variáveis de ambiente")

O site é estático (GitHub Pages) e não tem servidor próprio, então a configuração fica em `agenda/config.js`:

- `SUPABASE_URL` — endereço do projeto (já preenchido).
- `SUPABASE_PUBLISHABLE_KEY` — chave **publishable/anon** (já preenchida). Ela foi feita para ficar no navegador: só faz o que as regras do banco (RLS) permitem.

**Nunca** coloque a *secret key* / *service_role* em nenhum arquivo do site.
Onde ver as chaves: **Project Settings → API Keys**.

---

## 3. Publicar no GitHub Pages

Envie os arquivos novos e alterados para o repositório, como você já faz com o site.
Esta pasta já está pronta para o GitHub: o modo demonstração local não vem nela.

---

## 4. Como a recepção usa

1. Abra o **endereço secreto da recepção** (enviado à parte; ele não aparece em nenhum menu). Salve nos favoritos do computador e do celular da recepção.
2. Entre com **Usuário** e **Senha** (há um botão para mostrar/ocultar a senha).
3. Procure o profissional (pode digitar sem acento: "cecilia", "cardio"…).
4. Toque/clique nos dias do calendário para marcar ou desmarcar. Dá para passar de mês e marcar vários dias.
5. Clique em **Salvar alterações**. Aparece **Agenda atualizada** e o site público atualiza sozinho em segundos.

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
- Escolha a semana com as setas. Até 6 profissionais por arte; se houver mais, o site divide em várias artes equilibradas (ex.: 13 → 5, 5 e 3).
- **Ordem:** primeiro quem atende todos os dias (segunda a sexta), em ordem alfabética; depois pela primeira data da semana e, no empate, ordem alfabética.
- Datas no formato das artes: "02/12", "02/12 e 04/12", "30/11 a 02/12", "TODOS OS DIAS", com "À TARDE"/"PELA MANHÃ" quando for meio período.
- O ícone é escolhido pela especialidade; dá para trocar na lista "Ordem na arte" (fica lembrado neste navegador).
- O título pode ser editado. Botões **Baixar** (PNG) e, no celular, **Compartilhar** (manda direto para Instagram/WhatsApp).

### No site: escolher a data
Na janela do profissional, o paciente toca numa data: ela fica marcada, as outras ficam apagadas e o botão vira "Agendar 09/12 pelo WhatsApp", já com a mensagem pronta com essa data. Tocar de novo desmarca.

### Gestão de profissionais (aba "Profissionais")
- **+ Adicionar profissional**, **Editar** e **Apagar profissional**.
- **Foto**: em Editar → *Escolher foto* (JPG, PNG ou WebP). O site recorta em quadrado e envia para o Supabase Storage. *Remover foto* volta para as iniciais.
- **Ativo**: desmarque para tirar o profissional da agenda e do site sem apagar nada.
- **Dados internos** (só quem faz login vê): telefone do profissional, observações e as **clínicas onde ele pede exames**, com nome, exames, telefone e endereço.
- Na agenda, o botão **Dados do profissional** mostra tudo isso com botões **Ligar**, **WhatsApp** e **Ver no mapa**.

Também é possível editar pelo Supabase em **Table Editor → professionals** (nome, especialidade, `photo_url`, `is_active`, `sort_order` = ordem na lista).

---

## 5. Segurança (o que o banco garante)

- Só contas cadastradas em `staff_accounts`, ativas e com a senha já trocada, conseguem gravar.
- Gravações só acontecem pela função `save_attendance_changes`, que confere a permissão por dentro. A tabela não aceita gravação direta.
- O público lê apenas o necessário para o carrossel: nome, especialidade, foto e datas de hoje em diante. Dados internos e clínicas de exames não são públicos.
- Cada profissional tem no máximo um registro por data (chave única). Repetir o salvamento não duplica.
- O "dia de hoje" segue o fuso de **America/Sao_Paulo**, e as datas são dias de calendário, sem deslocamento de fuso.

## Endereços

- Página pública da agenda: `clinicaconradoalmeida.com.br/agenda/` (é para onde o menu "Agenda" leva).
- Área da recepção: endereço secreto, que não aparece em menu nem no Google. Ele não está escrito neste guia de propósito.
- Os menus usam endereços sem ".html" (`/blog`, `/agenda/`).

O endereço secreto só deixa a área difícil de achar. Quem protege de verdade é o login (usuário e senha) e as regras do banco. Como o repositório no GitHub é público, quem olhar os arquivos do repositório consegue ver o nome da página.
