# Sem milagre eu não consigo — Personagens e Grupos da Guild

Site estático (GitHub Pages) + Supabase (plano free) para a guild controlar os personagens dos membros e montar grupos/parties.

- **Personagens:** cada membro cadastra e edita os próprios; todos veem os da guild (agrupados por jogador, no estilo "tela de seleção" do RO).
- **Grupos:** cria a party, escolhe os personagens, avisos de share de XP (> 15 níveis), 2 chars do mesmo jogador e contagem de suportes. Botão para copiar a lista para o Discord/WhatsApp.
- **Membros (admin):** aprovar/bloquear contas, promover admin.
- **Quem pode o quê:** qualquer visitante **lê**. Para **escrever** precisa de conta **aprovada** por um admin. Cada um edita só o que é seu; admin edita tudo. As regras são aplicadas no servidor (RLS), não só na tela.
- O **primeiro usuário a se cadastrar** vira admin automaticamente.

---

## Passo a passo

### 1. Criar o projeto no Supabase
1. Entre em <https://supabase.com>, faça login e clique em **New project** (plano **Free**).
2. Escolha nome, senha do banco (guarde) e a região mais próxima (ex.: South America – São Paulo).
3. Espere uns 2 minutos até o projeto ficar pronto.

### 2. Criar as tabelas e regras
1. No menu lateral: **SQL Editor → New query**.
2. Cole **todo** o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. Deve aparecer "Success".

### 3. Configurar o login (Authentication)
1. **Authentication → Sign In / Providers → Email**: deixe habilitado.
2. **Confirmação de e-mail:** o e-mail padrão do Supabase free é limitado (poucos e-mails por hora e só para teste). Duas opções:
   - **Simples (recomendado para uma guild pequena):** desligue **Confirm email**. Quem se cadastra já entra, e a proteção contra desconhecidos é a **aprovação do admin**.
   - **Com confirmação:** deixe ligado e configure um SMTP próprio em *Authentication → SMTP Settings* (ex.: Resend, Brevo). Veja a [documentação](https://supabase.com/docs/guides/auth/auth-smtp).
3. **Authentication → URL Configuration:**
   - **Site URL:** `https://SEU-USUARIO.github.io/app-guild-ragnarok/`
   - Em **Redirect URLs**, adicione a mesma URL.

### 4. Colocar as chaves no site
1. No Supabase: **Project Settings → API** (ou **Data API**). Copie a **Project URL** e a chave **anon / public** (ou *publishable*).
2. Edite [`config.js`](config.js) e preencha `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `NOME_GUILD`.
3. A chave anon é pública por natureza (fica visível no site). **Nunca** use a `service_role`/*secret* aqui.

### 5. Publicar no GitHub Pages
1. No GitHub: repositório → **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)` e **Save**.
3. Pages gratuito exige repositório **público** (se o repo estiver privado, vá em *Settings → General → Danger Zone → Change visibility*). Não há segredos no código: a segurança está no RLS.
4. Em ~1 minuto o site abre em `https://SEU-USUARIO.github.io/app-guild-ragnarok/`.

### 6. Primeiro acesso
1. Abra o site, clique em **Criar conta** e cadastre **você primeiro** — você vira **admin**.
2. Mande o link para a guild. Quem se cadastrar fica **Pendente** até você aprovar na aba **Membros**.

---

## Estrutura
| Arquivo | Para quê |
|---|---|
| `index.html`, `app.js`, `style.css` | O site (Tailwind via CDN, sem build) |
| `config.js` | URL e chave anon do Supabase |
| `supabase/schema.sql` | Tabelas, gatilhos e regras de segurança (RLS) |
| `img/` | Sprites e emblemas das classes |

## Dicas
- **Projeto pausado:** o Supabase free pausa projetos sem uso por 7 dias; basta abrir o painel e clicar em *Restore*. Acessar o site com frequência evita isso.
- **Sem permissão ao salvar?** Confira se sua conta aparece como *Aprovado* na aba Membros.
- Para testar localmente: `python3 -m http.server 8000` e abra `http://localhost:8000` (adicione essa URL em *Redirect URLs* se usar confirmação de e-mail).
