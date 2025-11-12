document.addEventListener('DOMContentLoaded', async () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const role = user.role || user.rol || '';
  const name = user.name || user.nombre || 'Usuario';

  if (!user || !role) {
    location.href = '/';
    return;
  }

  const who = document.getElementById('who');
  if (who) who.textContent = `${name} · ${role}`;

  const adminLink = document.getElementById('adminLink');
  if (adminLink && role === 'admin') adminLink.classList.remove('hidden');

  const logout = document.getElementById('logout');
  if (logout) logout.onclick = () => { localStorage.clear(); location.href = '/'; };

  async function loadAulas() {
    const res = await fetch('/api/aulas');
    const aulas = await res.json();

    const container =
      document.getElementById('aulasContainer') ||
      document.getElementById('croquisAulas') ||
      document.querySelector('.aulas-container') ||
      document.querySelector('.croquis-container');

    if (!container) return;

    container.innerHTML = aulas.map(a => `
      <div class="aula-card cursor-pointer border border-slate-700 rounded-xl p-4 hover:bg-slate-800/50 transition" data-id="${a.id}">
        <div class="flex items-center gap-2">
          <span class="inline-block w-3 h-3 rounded-full" style="background:${a.color || '#22c55e'}"></span>
          <h3 class="font-semibold">${a.nombre}</h3>
        </div>
        <p class="text-sm text-slate-400">${a.modulo}</p>
        <p class="${a.estado === 'Libre' ? 'text-emerald-400' : 'text-rose-400'} mt-1">${a.estado}</p>
      </div>
    `).join('');

    container.querySelectorAll('.aula-card').forEach(el => {
      el.addEventListener('click', () => {
        location.href = '/room.html?id=' + el.dataset.id;
      });
    });
  }

  const bell = document.getElementById('notifBell');
  const panel = document.getElementById('notifPanel');
  const dot = document.getElementById('notifDot');
  const list = document.getElementById('notifList');
  const closeBtn = document.getElementById('notifClose');

  function togglePanel(forceClose) {
    if (!panel) return;
    if (forceClose) panel.classList.add('hidden');
    else panel.classList.toggle('hidden');
  }

  if (bell) bell.addEventListener('click', () => togglePanel());
  if (closeBtn) closeBtn.addEventListener('click', () => togglePanel(true));

  async function loadNotifs() {
    const r = await fetch('/api/notificaciones?role=' + encodeURIComponent(role));
    const data = await r.json();

    if (Array.isArray(data) && data.length > 0) dot?.classList.remove('hidden');

    if (list) {
      list.innerHTML = data.map(n => {
        let p = {};
        try { p = JSON.parse(n.payload || '{}'); } catch {}

        const when = new Date(n.created_at || Date.now()).toLocaleString();

        let text = '';
        if (n.type === 'reserva') {
          text = `Reserva registrada`;
        } else if (n.type === 'danio') {
          text = `Reporte de daño enviado`;
        } else {
          text = n.type;
        }

        return `
          <div class="rounded-xl border border-slate-700 bg-slate-800/50 p-2">
            <div>${text}</div>
            <div class="text-xs text-slate-400">${when}</div>
          </div>
        `;
      }).join('');
    }
  }

  loadAulas();
  loadNotifs();
  setInterval(loadAulas, 10000);
  setInterval(loadNotifs, 10000);
});


// ==== [Holo add] Mostrar 'Reservada por' y Tab de Técnico ====
async function fetchReservaActiva(roomId){
  try{
    const r = await jsonFetch(`/api/aulas/${roomId}/reserva_activa`);
    return r || {activa:false};
  }catch{ return {activa:false}; }
}

async function enhanceRoomCards(){
  const rooms = await jsonFetch('/api/aulas');
  for(const r of rooms){
    const card = document.querySelector(`[data-room-id="${r.id}"]`);
    if(!card) continue;
    const active = await fetchReservaActiva(r.id);
    const statusEl = card.querySelector('.room-status');
    if(active && active.activa && active.por){
      statusEl.innerHTML = `Reservada por ${active.por}`;
      statusEl.classList.remove('text-emerald-400');
      statusEl.classList.add('text-amber-400');
    }
  }
}

async function renderDamagesTab(){
  const user = JSON.parse(localStorage.getItem('user')||'{}');
  if(user.role!=='tecnico') return;
  // Create tab button if not present
  let nav = document.getElementById('dashTabs');
  if(!nav){
    nav = document.createElement('div');
    nav.id = 'dashTabs';
    nav.className = 'mt-4 flex gap-2';
    document.body.insertBefore(nav, document.body.firstChild);
  }
  if(!document.getElementById('tabTecnico')){
    const btn = document.createElement('button');
    btn.id = 'tabTecnico';
    btn.className = 'px-3 py-1 rounded bg-slate-800 hover:bg-slate-700';
    btn.textContent = 'Recursos Dañados';
    nav.appendChild(btn);
    btn.onclick = ()=>{
      document.getElementById('panelTecnico')?.classList.toggle('hidden');
    };
  }
  if(!document.getElementById('panelTecnico')){
    const panel = document.createElement('section');
    panel.id = 'panelTecnico';
    panel.className = 'hidden rounded-2xl p-5 bg-slate-900/60 border border-slate-800 mt-6';
    panel.innerHTML = `<h3 class="text-xl font-bold mb-3">Recursos reportados como dañados</h3>
      <div class="overflow-auto">
        <table class="min-w-full text-sm">
          <thead><tr>
            <th class="text-left p-2">Aula</th>
            <th class="text-left p-2">Tipo</th>
            <th class="text-left p-2">Código</th>
            <th class="text-left p-2">Descripción</th>
            <th class="text-left p-2">Acción</th>
          </tr></thead>
          <tbody id="tblDamages"></tbody>
        </table>
      </div>`;
    document.body.appendChild(panel);
  }
  const data = await jsonFetch('/api/danios');
  const tbody = document.getElementById('tblDamages');
  tbody.innerHTML = (data||[]).map(d=>`<tr class="border-t border-slate-800">
      <td class="p-2">${d.aula||''}</td>
      <td class="p-2">${d.type||''}</td>
      <td class="p-2">${d.code||''}</td>
      <td class="p-2">${d.description||''}</td>
      <td class="p-2"><button class="px-3 py-1 rounded bg-emerald-700" data-reparar="${d.recurso_id||''}">Marcar reparado</button></td>
    </tr>`).join('') || `<tr><td class="p-2" colspan="5">Sin reportes</td></tr>`;
  tbody.querySelectorAll('button[data-reparar]').forEach(btn=>{
    btn.onclick = async ()=>{
      const id = +btn.getAttribute('data-reparar');
      if(!id) return;
      await jsonFetch(`/api/recursos/${id}/reparar`, { method:'PATCH' });
      if(typeof $toast==='function') $toast('Recurso marcado como reparado','success');
      await renderDamagesTab();
    };
  });
}

document.addEventListener('DOMContentLoaded', ()=>{
  setTimeout(enhanceRoomCards, 400);
  setTimeout(renderDamagesTab, 600);
});
// ==== [fin add] ====
