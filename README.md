# Centro Clínico Conrado Almeida

Website institucional e plataforma de blog do **Centro Clínico Conrado Almeida** (Saúde Integrada, Pneumologia, Odontologia, Exames de Imagem e Estética & Saúde).

- **Domínio de Produção:** [clinicaconradoalmeida.com.br](https://clinicaconradoalmeida.com.br)
- **Hospedagem:** GitHub Pages

---

## 📁 Estrutura de Arquivos

| Arquivo / Pasta | Descrição |
| :--- | :--- |
| `index.html` | Página inicial institucional da clínica com carrossel dinâmico, especialidades, equipe, fotos e chamada para WhatsApp. |
| `blog.html` | Página do blog com busca em tempo real por termos, filtro por categorias e listagem responsiva dos artigos. |
| `artigo.html` | Página de leitura completa de cada artigo com carregamento dinâmico via URL (`?slug=...`), índice, autor e CTA. |
| `admin-blog.html` | Painel administrativo interno para criar, editar, excluir e publicar artigos (login conferido na API da Cloudflare). |
| `styles.css` | Folha de estilos principal do site (design responsivo, paleta refinada, glassmorphism e efeitos fluidos). |
| `blog.css` | Folha de estilos dedicada ao blog, artigo e painel de administração. |
| `script.js` | Scripts de navegação, carrossel de fotos, menu mobile e modais da página inicial. |
| `blog-data.js` | Gerenciador de artigos do blog com integração à API na Cloudflare e fallback local. |
| `agendamento.html` | Área da recepção: login, agenda de dias de atendimento por profissional e gestão de profissionais (API na Cloudflare). |
| `agenda/` | Código da agenda: recepção, "Próximos atendimentos" no site e gerador de artes. |
| `cloudflare/` | API do blog e da agenda (Worker `conrado-blog`) e tabelas do banco D1 `conrado-blog`. |
| `supabase/migrations/` | Histórico da estrutura antiga no Supabase (não é mais usada). Guia atual em **[AGENDA.md](AGENDA.md)**. |
| `CNAME` | Apontamento de domínio personalizado para o GitHub Pages (`clinicaconradoalmeida.com.br`). |
| `assets/` | Diretório de imagens otimizadas (fotos da clínica, fotos dos especialistas, capas do blog em WebP e logos). |
| `imgs/` | Favicon e ícone da marca. |
| `.gitignore` | Arquivos ignorados pelo controle de versão. |

---

## 🚀 Como Subir para o GitHub

Se você já possui o repositório remoto criado no GitHub, basta seguir estes passos:

```bash
# 1. Entrar na pasta
cd git-pronto

# 2. Inicializar o git (se ainda não estiver inicializado)
git init
git add .
git commit -m "feat: site Centro Clínico Conrado Almeida pronto para produção"

# 3. Vincular ao seu repositório remoto no GitHub
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git

# 4. Enviar os arquivos
git push -u origin main --force
```

---

## 🌐 Publicação no GitHub Pages

1. Acesse o repositório no GitHub.
2. Vá em **Settings** > **Pages**.
3. Em **Source**, selecione a branch `main` e a pasta `/ (root)`.
4. Clique em **Save**.
5. O domínio personalizado `clinicaconradoalmeida.com.br` será configurado automaticamente graças ao arquivo `CNAME` já incluído.
