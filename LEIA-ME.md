# Enlace Matrimonial

Gestão de casamentos com acesso separado para cerimonialista e casal.

- **GitHub Pages** entrega as telas (`index.html`, `app.css`, `app.js`, `config.js`).
- **Supabase** guarda as contas, as senhas e os dados. As regras de acesso estão em `banco.sql`.

## Colocar no ar

1. **Supabase:** crie um projeto (região São Paulo, se disponível).
2. **Banco:** no SQL Editor, cole todo o `banco.sql` e execute uma vez.
3. **Chave:** em Settings > API Keys, copie a chave *publishable*. Preencha `config.js` com ela e com o endereço do projeto (`https://....supabase.co`). Essa chave pode ficar pública. A chave *secret* nunca entra aqui.
4. **GitHub:** envie os arquivos desta pasta para a raiz de um repositório. Em Settings > Pages, escolha *Deploy from a branch*, `main`, `/ (root)`.
5. **Endereço:** no Supabase, em Authentication > URL Configuration, coloque o endereço do Pages (com a barra final) em *Site URL* e em *Redirect URLs*.
6. **E-mails:** configure um SMTP próprio em Authentication. Sem isso, o Supabase só envia e-mails para membros da sua equipe, no máximo 2 por hora, e clientes não conseguem confirmar a conta nem recuperar a senha.
7. **Senha:** em Authentication, defina o mínimo de 10 caracteres, com letras e números.

## Quem pode o quê

| | Cerimonialista | Casal |
|---|---|---|
| Fornecedores, pagamentos, mesas, roteiro e checklist | Altera | Só vê |
| Convidados e dados da festa | Altera | Altera |
| Tarefas do casal | Inclui e edita | Altera e conclui |
| Anotações internas dos fornecedores | Vê e altera | Não recebe |
| Convidar e remover o casal | Sim | Não |

Essas regras são aplicadas no banco, não só na tela.

## Limites atuais

- As mensagens de WhatsApp e a tela do fornecedor ainda são simulação.
- O Google Agenda recebe os prazos por link ou arquivo, sem sincronização automática.
- No plano gratuito, o Supabase pausa projetos após 1 semana sem uso e não inclui backup automático.
- Antes de usar com clientes reais, publique uma política de privacidade: o sistema guarda nomes, telefones e restrições alimentares de convidados.
