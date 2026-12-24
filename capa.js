// Página de apresentação. Os dados aqui são só um exemplo e não saem do navegador.
{
  // Quem já entrou, ou chegou por um link de e-mail ou convite, não vê a apresentação piscar.
  let dentro = /access_token|convite|error|lista=/.test(location.hash);
  try { dentro = dentro || !!localStorage.getItem('enlace-sessao') || !!localStorage.getItem('enlace-convite'); } catch {}
  if (dentro) document.documentElement.classList.add('dentro');

  const DIAS = {
    7: [['Fechar o número do buffet', 'gestão']],
    10: [['Pagar a segunda parcela da Banda Maré, R$ 2.900', 'gestão']],
    12: [['Fechar o mapa de mesas', 'casal'], ['Enviar o roteiro aos fornecedores', 'gestão']],
    15: [['Confirmar horário com os fornecedores', 'gestão']],
    21: [['Separar documentos e alianças', 'casal']],
    22: [['Festa de Marina e Rafael, às 16h30', 'o grande dia']]
  };
  document.addEventListener('DOMContentLoaded', () => {
    const c = document.getElementById('capa'), q = s => c.querySelector(s), todos = s => [...c.querySelectorAll(s)];

    // Cerimonialista ou casal
    const ver = quem => {
      todos('[data-ver]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === quem));
      todos('[data-visao]').forEach(p => { p.hidden = p.dataset.visao !== quem; });
    };

    // Calendário de maio de 2027, que começa em um sábado
    const mes = q('.mes');
    ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].forEach(d => { const s = document.createElement('small'); s.textContent = d; mes.append(s); });
    for (let i = 0; i < 6; i++) mes.append(document.createElement('span'));
    for (let d = 1; d <= 31; d++) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = d;
      if (DIAS[d]) { b.dataset.dia = d; b.setAttribute('aria-label', `${d} de maio, ${DIAS[d].length} ${DIAS[d].length > 1 ? 'itens' : 'item'}`); b.append(document.createElement('i')); }
      else b.disabled = true;
      if (d === 22) b.className = 'festa';
      mes.append(b);
    }
    const dia = d => {
      todos('[data-dia]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dia === String(d)));
      const det = q('#cdet'), t = document.createElement('b'), ul = document.createElement('ul');
      t.textContent = `${d} de maio`;
      DIAS[d].forEach(([x, de]) => { const li = document.createElement('li'), s = document.createElement('small'); li.textContent = x + ' '; s.textContent = `(${de})`; li.append(s); ul.append(li); });
      det.replaceChildren(t, ul);
    };
    dia(12);

    // Checklist do dia
    const conta = () => {
      const l = todos('#cdia input'), n = l.filter(x => x.checked).length;
      q('#cnum').textContent = `${n} de ${l.length} conferidos`;
      q('.prog i').style.width = n / l.length * 100 + '%';
    };
    conta();
    q('#cdia').addEventListener('change', conta);

    c.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ver) ver(b.dataset.ver);
      if (b.dataset.dia) dia(+b.dataset.dia);
      if (b.dataset.ir) document.getElementById(b.dataset.ir).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    });
  });
}
