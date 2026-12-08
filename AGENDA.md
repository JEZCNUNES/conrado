# Agenda de atendimentos — guia de instalação e uso

Tudo aqui é feito **pelo navegador**, sem digitar comandos.

## O que foi adicionado ao site

| Arquivo / pasta | Para que serve |
| :--- | :--- |
| `agendamento.html` | Página da recepção: login, escolha do profissional, calendário e gestão de profissionais. |
| `agenda/` | Código da agenda (`admin.js`, `public-carousel.js`, `agenda.css`, acesso ao Supabase). |
| `agenda/config.js` | Endereço do Supabase e chave **pública**. Nada secreto. |
| `supabase/migrations/` | Os dois arquivos SQL que criam as tabelas, as permissões e os 30 profissionais. |
| `assets/especialistas/rosto/` | Fotos recortadas no formato redondo usado nos cards. |
| `index.html` | Ganhou a seção **Próximos atendimentos** e o link **Agendamento** no menu (também no blog). |

---

## 1. Preparar o Supabase (uma vez só)

Entre em <https://supabase.com/dashboard> e abra o projeto da clínica.

### 1.1 Criar as tabelas
1. Menu da esquerda → **SQL Editor** → **New query**.
2. Abra o arquivo `supabase/migrations/20261207120000_agenda_atendimentos.sql` no Bloco de Notas, copie tudo, cole no Supabase e clique em **Run**.
3. Faça o mesmo com `supabase/migrations/20261207120100_seed_professionals.sql` (cadastra os 30 profissionais).

Os dois arquivos podem ser executados de novo sem estragar nada nem duplicar profissionais.

### 1.2 Fechar o cadastro público
**Authentication → Sign In / Providers** → desligue **Allow new users to sign up** → **Save**.
Assim ninguém consegue criar conta pelo site.

### 1.3 Criar a conta da recepção (usuário `admin`)
1. **Authentication → Users → Add user → Create new user**.
2. E-mail: um e-mail da clínica, por exemplo `recepcao@clinicaconradoalmeida.com.br`
   (a recepcionista **não** digita esse e-mail; ela entra só com `admin`).
3. Senha: crie uma **senha temporária** forte (não use 1235). Marque **Auto Confirm User**. Clique em **Create user**.
4. Volte ao **SQL Editor**, cole a linha abaixo trocando o e-mail pelo que você usou e clique em **Run**:

   ```sql
   select public.agenda_register_staff('admin', 'recepcao@clinicaconradoalmeida.com.br');
   ```

5. Passe a senha temporária para a recepcionista. No primeiro acesso, o site obriga a criar uma senha nova. Enquanto ela não trocar, a conta não consegue gravar nada.

Para criar outra recepcionista, repita os passos com outro e-mail e outro usuário (ex.: `recepcao2`).
Para bloquear uma conta: **Table Editor → staff_accounts** → desmarque `is_active`.
Se ela esquecer a senha: **Authentication → Users** → na conta → **Send password recovery** ou defina uma nova senha temporária e rode o passo 4 de novo.

### 1.4 Conferir o tempo real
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

1. No site, clique em **Agendamento** (no menu do computador ou no menu ☰ do celular).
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
