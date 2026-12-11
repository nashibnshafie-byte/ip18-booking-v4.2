(() => {
  const KEY = 'yes-queensbay-bookings-v1';
  const $ = id => document.getElementById(id);
  let data = load();
  let editingId = null;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(data)); }

  const statusClass = {
    'Pending Pickup': 'pending',
    'Cancelled': 'cancelled',
    'No Answer': 'noanswer',
    'Waiting Stock': 'waiting'
  };

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmtDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
  // Malaysian numbers: 012-345 6789 -> 60123456789
  function waNumber(p) {
    let n = String(p).replace(/\D/g, '');
    if (n.startsWith('00')) n = n.slice(2);
    else if (n.startsWith('0')) n = '60' + n.slice(1);
    return n;
  }
  function messages(b) {
    const phone = `${b.model} (${b.color}, ${b.storage})`;
    return [
      `Hi ${b.name}, this is YES Queensbay Mall. Your booking for ${phone} is confirmed. Thank you for choosing YES!`,
      `Hi ${b.name}, your ${phone} is now available for pickup at YES Queensbay Mall. Please let us know which date you would like to pick it up.`,
      `Hi ${b.name}, thank you for your purchase of the ${b.model} at YES Queensbay Mall. We appreciate your support!`
    ];
  }

  function render() {
    const q = $('search').value.trim().toLowerCase();
    const f = $('filter').value;
    const list = data
      .filter(b => !f || b.status === f)
      .filter(b => !q || b.name.toLowerCase().includes(q) || b.phone.replace(/\D/g,'').includes(q.replace(/\D/g,'') || '\u0000') || b.phone.toLowerCase().includes(q))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created);

    $('rows').innerHTML = list.map(b => `
      <tr class="${statusClass[b.status] || ''}">
        <td>${fmtDate(b.date)}</td>
        <td class="name">${esc(b.name)}</td>
        <td>${esc(b.model)}</td>
        <td>${esc(b.color)}</td>
        <td>${esc(b.storage)}</td>
        <td>${esc(b.phone)}</td>
        <td class="status">${esc(b.status)}</td>
        <td><button class="btn small wa-btn" data-wa="${b.id}">WhatsApp</button></td>
        <td class="actions">
          <button class="btn small ghost" data-edit="${b.id}">Edit</button>
          <button class="btn small danger" data-del="${b.id}">Delete</button>
        </td>
      </tr>`).join('');
    $('empty').hidden = list.length > 0 || data.length > 0;
    $('count').textContent = `${list.length} of ${data.length} bookings shown`;
  }

  function openForm(b) {
    editingId = b ? b.id : null;
    $('formTitle').textContent = b ? 'Edit booking' : 'New booking';
    $('f_date').value = b ? b.date : new Date().toISOString().slice(0, 10);
    $('f_name').value = b ? b.name : '';
    $('f_model').value = b ? b.model : 'iPhone 18 Pro';
    $('f_color').value = b ? b.color : 'Burgundy';
    $('f_storage').value = b ? b.storage : '256GB';
    $('f_phone').value = b ? b.phone : '';
    $('f_status').value = b ? b.status : 'Pending Pickup';
    $('formDialog').showModal();
  }

  $('addBtn').onclick = () => openForm(null);
  $('cancelForm').onclick = () => $('formDialog').close();
  $('closeWa').onclick = () => $('waDialog').close();

  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const rec = {
      date: $('f_date').value,
      name: $('f_name').value.trim(),
      model: $('f_model').value,
      color: $('f_color').value,
      storage: $('f_storage').value,
      phone: $('f_phone').value.trim(),
      status: $('f_status').value
    };
    if (!rec.name || !rec.phone) return;
    if (editingId) {
      data = data.map(b => b.id === editingId ? { ...b, ...rec } : b);
    } else {
      data.push({ id: String(Date.now()) + Math.random().toString(36).slice(2, 6), created: Date.now(), ...rec });
    }
    save(); render();
    $('formDialog').close();
  });

  $('rows').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.edit) openForm(data.find(b => b.id === t.dataset.edit));
    if (t.dataset.del) {
      const b = data.find(x => x.id === t.dataset.del);
      if (b && confirm(`Delete booking for ${b.name}?`)) {
        data = data.filter(x => x.id !== b.id);
        save(); render();
      }
    }
    if (t.dataset.wa) {
      const b = data.find(x => x.id === t.dataset.wa);
      const num = waNumber(b.phone);
      const msgs = messages(b);
      $('waTo').textContent = `${b.name} · ${b.phone}`;
      [1, 2, 3].forEach(i => {
        $('wa' + i).href = `https://wa.me/${num}?text=${encodeURIComponent(msgs[i - 1])}`;
      });
      $('waDialog').showModal();
    }
  });
  ['wa1', 'wa2', 'wa3'].forEach(id => $(id).addEventListener('click', () => setTimeout(() => $('waDialog').close(), 200)));

  $('search').addEventListener('input', render);
  $('filter').addEventListener('change', render);

  $('exportBtn').onclick = () => {
    const head = ['Date', 'Name', 'Model', 'Color', 'Storage', 'Phone', 'Status'];
    const rows = data.map(b => [b.date, b.name, b.model, b.color, b.storage, b.phone, b.status]);
    const csv = [head, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    a.download = `yes-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
