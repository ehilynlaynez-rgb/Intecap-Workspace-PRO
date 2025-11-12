
const API = location.origin + '/api';

function $(s){ return document.querySelector(s); }
function el(tag, cls){ const e=document.createElement(tag); if(cls) e.className=cls; return e; }

async function jsonFetch(url, opts={}){
  const r = await fetch(url, { headers:{'Content-Type':'application/json'}, ...opts });
  if(!r.ok) throw new Error((await r.text())||r.statusText);
  try{ return await r.json(); }catch{ return {}; }
}

document.addEventListener('DOMContentLoaded', async ()=>{
  const params = new URLSearchParams(location.search);
  const aulaId = +(params.get('id')||0);
  if(!aulaId){ location.href='/dashboard.html'; return; }

  const aulas = await jsonFetch('/api/aulas');
  const aula = aulas.find(a=> a.id===aulaId);
  if(!aula){ $toast('Aula no encontrada','error'); location.href='/dashboard.html'; return; }
  $('#roomTitle').textContent = aula.nombre;

  // Show active reservation string
  try{
    const act = await jsonFetch(`/api/aulas/${aulaId}/reserva_activa`);
    const badge = $('#roomStatus');
    if(act.activa){
      const fin = new Date(act.fin);
      const hora = fin.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
      badge.innerHTML = `<span class="ocupada">Reservada por Majo hasta ${hora}</span>`;
    }else{
      badge.innerHTML = `<span class="libre">Libre</span>`;
    }
  }catch{ /* ignore */ }

  // Build order: Reservar, Préstamo, Daño, Lista
  setupReserva(aulaId);
  await loadRecursos(aulaId, aulas); // also sets selects used by préstamo y daño
  setupPrestamo(aulaId, aulas);
  setupDanio(aulaId);
});

function defaultDatePair(){
  const now = new Date();
  const start = new Date(now.getTime() + 5*60*1000);
  const end = new Date(start.getTime() + 60*60*1000);
  const iso = d => new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  return { start: iso(start), end: iso(end) };
}

function setupReserva(aulaId){
  const {start,end} = defaultDatePair();
  $('#res_start').value = start;
  $('#res_end').value = end;
  $('#reserveForm').onsubmit = async (e)=>{
    e.preventDefault();
    const user = JSON.parse(localStorage.getItem('user')||'{}');
    const body = {
      room_id: aulaId,
      user_id: user.id || 1,
      start: $('#res_start').value,
      end: $('#res_end').value
    };
    const r = await jsonFetch('/api/reservas', { method:'POST', body: JSON.stringify(body) });
    if(r.error){ $toast(r.error,'error'); return; }
    $toast('Reserva creada','success');
  };
}

async function loadRecursos(aulaId, aulas){
  const recursos = await jsonFetch(`/api/aulas/${aulaId}/recursos`);
  const colorMapa = {}; (aulas||[]).forEach(a=> colorMapa[a.id]=a.color||'#22c55e');

  // lista principal
  const list = $('#recursosList'); list.innerHTML='';
  recursos.forEach(rc=>{
    const row = el('div','flex items-center justify-between bg-slate-900/60 border border-slate-800 rounded-xl p-3');
    row.innerHTML = `<div class="flex items-center gap-2 text-sm">
      <span class="inline-block w-3 h-3 rounded-full" style="background:${colorMapa[aulaId]}"></span>
      <b>${rc.tipo}</b> <span class="text-slate-400">${rc.codigo||''}</span>
    </div>
    <div class="${(rc.estado==='Libre'?'libre':'ocupada')}">${rc.estado}</div>`;
    list.appendChild(row);
  });

  // selects para préstamo y daño
  $('#loanResource').innerHTML = recursos.map(r=> `<option value="${r.codigo}">${r.tipo} · ${r.codigo}</option>`).join('');
  $('#damageResource').innerHTML = recursos.map(r=> `<option value="${r.codigo}">${r.tipo} · ${r.codigo}</option>`).join('');
}

function setupPrestamo(aulaId, aulas){
  // llenar desplegable de aulas origen/destino
  const selDestino = $('#loanToRoom');
  selDestino.innerHTML = (aulas||[]).map(r=> `<option value="${r.id}">${r.nombre}</option>`).join('');
  $('#loanForm').onsubmit = async (e)=>{
    e.preventDefault();
    const recurso_codigo = $('#loanResource').value;
    const aula_destino_id = +$('#loanToRoom').value;
    const body = { recurso_codigo, aula_origen_id: aulaId, aula_destino_id };
    const r = await jsonFetch('/api/prestamos', { method:'POST', body: JSON.stringify(body) });
    if(r.error){ $toast(r.error,'error'); return; }
    $toast('Préstamo registrado','success');
  };
}

function setupDanio(aulaId){
  $('#damageForm').onsubmit = async (e)=>{
    e.preventDefault();
    const recurso_id = $('#damageResource').value;
    const descripcion = $('#damageDesc').value.trim();
    const body = { recurso_id, descripcion };
    const r = await jsonFetch('/api/danios', { method:'POST', body: JSON.stringify(body) });
    if(r.error){ $toast(r.error,'error'); return; }
    $toast('Reporte de daño enviado','success');
  };
}


// ==== [Holo add] Render tablas de Aula ====
async function renderRecursosTabla(aulaId){
  const contId = 'roomResourcesTable';
  let cont = document.getElementById(contId);
  if(!cont){
    cont = document.createElement('section');
    cont.id = contId;
    cont.className = 'rounded-2xl p-5 bg-slate-900/60 border border-slate-800 mt-6';
    cont.innerHTML = `<h3 class="text-xl font-bold mb-3">Recursos del aula (tabla)</h3>
      <div class="overflow-auto">
        <table class="min-w-full text-sm">
          <thead class="text-slate-300">
            <tr><th class="text-left p-2">Tipo</th><th class="text-left p-2">Código</th><th class="text-left p-2">Estado</th></tr>
          </thead>
          <tbody id="tblRecursos"></tbody>
        </table>
      </div>`;
    document.querySelector('.grid.md<option value="${r.id||idx}"><option value="${r.id||idx}">:grid-cols-2.gap-6')?.after(cont) || document.body.appendChild(cont);
  }
  const data = await jsonFetch(`/api/aulas/${aulaId}/recursos`);
  const tbody = document.getElementById('tblRecursos');
  tbody.innerHTML = (data||[]).map(r=>`<tr class="border-t border-slate-800">
      <td class="p-2">${r.tipo||''}</td>
      <td class="p-2">${(r.codigo||'').replace(/<option value="${r.id||idx}"><option value="${r.id||idx}">n/g,'<br>')}</td>
      <td class="p-2">${r.estado||''}</td>
    </tr>`).join('') || `<tr><td class="p-2" colspan="3">Sin recursos</td></tr>`;
}

async function renderReservasTabla(aulaId){
  const contId = 'roomReservasTable';
  let cont = document.getElementById(contId);
  if(!cont){
    cont = document.createElement('section');
    cont.id = contId;
    cont.className = 'rounded-2xl p-5 bg-slate-900/60 border border-slate-800 mt-6';
    cont.innerHTML = `<h3 class="text-xl font-bold mb-3">Historial de reservas</h3>
      <div class="overflow-auto">
        <table class="min-w-full text-sm">
          <thead class="text-slate-300">
            <tr><th class="text-left p-2">Usuario</th><th class="text-left p-2">Inicio</th><th class="text-left p-2">Fin</th><th class="text-left p-2">Estado</th></tr>
          </thead>
          <tbody id="tblReservas"></tbody>
        </table>
      </div>`;
    document.getElementById('roomResourcesTable')?.after(cont) || document.body.appendChild(cont);
  }
  const data = await jsonFetch(`/api/aulas/${aulaId}/reservas`);
  const tbody = document.getElementById('tblReservas');
  tbody.innerHTML = (data||[]).map(r=>`<tr class="border-t border-slate-800">
      <td class="p-2">${r.usuario||''}</td>
      <td class="p-2">${r.start||''}</td>
      <td class="p-2">${r.end||''}</td>
      <td class="p-2">${r.status||''}</td>
    </tr>`).join('') || `<tr><td class="p-2" colspan="4">Sin reservas registradas</td></tr>`;
}

document.addEventListener('DOMContentLoaded', async ()=>{
  const params = new URLSearchParams(location.search);
  const aulaId = +(params.get('id')||0);
  await renderRecursosTabla(aulaId);
  await renderReservasTabla(aulaId);
});
// ==== [fin add] ====
