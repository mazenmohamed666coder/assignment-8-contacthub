const STORAGE_KEY = 'contacthub.contacts';

const $ = (id) => document.getElementById(id);
const form = $('contactForm');
const modal = new bootstrap.Modal($('contactModal'));

let contacts = load();
let editingId = null; 
let photoData = ''; 

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    Swal.fire({ icon: 'error', title: 'Storage is full', text: 'This change will be lost on reload.' });
    return false;
  }
  return true;
}

function escapeHTML(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML.replace(/"/g, '&quot;');
}

function normalizePhone(phone) {
  return phone
    .replace(/[\s-]/g, '')
    .replace(/^(\+20|0020)/, '0');
}

function toast(title) {
  Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false });
}

function showPreview() {
  $('preview').innerHTML = photoData
    ? `<img src="${photoData}" alt="Contact photo">`
    : '<i class="bi bi-person-fill"></i>';
}

$('photo').addEventListener('change', async () => {
  const file = $('photo').files[0];
  if (!file) return;
  try {
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 200;
    const side = Math.min(image.width, image.height); 
    canvas.getContext('2d').drawImage(image,
      (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 200, 200);
    photoData = canvas.toDataURL('image/jpeg', 0.8);
    showPreview();
  } catch {
    Swal.fire({ icon: 'error', title: 'Could not read this image' });
  }
});

function cardHTML(c) {
  const name = escapeHTML(c.name);
  const phone = escapeHTML(c.phone);
  const email = escapeHTML(c.email);

  return `
    <div class="col-md-6">
      <article class="contact" data-id="${c.id}">
        <div class="d-flex gap-3 mb-2">
          <div class="avatar">${c.photo ? `<img src="${escapeHTML(c.photo)}" alt="">` : escapeHTML(c.name[0].toUpperCase())}</div>
          <div class="min-w-0">
            <h3 class="h6 mb-1">${name}</h3>
            <p class="small mb-0">${phone}</p>
            <p class="small text-secondary mb-0">${email}</p>
            ${c.address ? `<p class="small mb-0">📍 ${escapeHTML(c.address)}</p>` : ''}
            ${c.group ? `<span class="badge text-bg-light">${escapeHTML(c.group)}</span>` : ''}
            ${c.notes ? `<p class="small text-secondary mb-0">${escapeHTML(c.notes)}</p>` : ''}
          </div>
        </div>
        <div class="d-flex gap-1">
          <a class="btn btn-sm btn-light" href="tel:${phone}" aria-label="Call">📞</a>
          ${c.email ? `<a class="btn btn-sm btn-light" href="mailto:${email}" aria-label="Email">✉️</a>` : ''}
          <button class="btn btn-sm btn-light ms-auto" data-action="fav" aria-label="Toggle favorite">
            <i class="bi ${c.favorite ? 'bi-star-fill text-warning' : 'bi-star'}"></i>
          </button>
          <button class="btn btn-sm btn-light" data-action="emergency" aria-label="Toggle emergency">
            <i class="bi ${c.emergency ? 'bi-heart-pulse-fill text-danger' : 'bi-heart-pulse'}"></i>
          </button>
          <button class="btn btn-sm btn-light" data-action="edit" aria-label="Edit"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-light text-danger" data-action="delete" aria-label="Delete"><i class="bi bi-trash"></i></button>
        </div>
      </article>
    </div>`;
}

function miniHTML(c, action) {
  return `
    <article class="d-flex align-items-center gap-2" data-id="${c.id}">
      <div class="me-auto">
        <strong class="d-block">${escapeHTML(c.name)}</strong>
        <small class="text-secondary">${escapeHTML(c.phone)}</small>
      </div>
      <a class="btn btn-sm btn-light" href="tel:${escapeHTML(c.phone)}" aria-label="Call">📞</a>
      <button class="btn btn-sm btn-light" data-action="${action}" aria-label="Remove from list">
        <i class="bi bi-x-lg"></i>
      </button>
    </article>`;
}

function render() {
  const term = $('search').value.trim().toLowerCase();
  const results = contacts.filter((c) =>
    [c.name, c.phone, c.email].some((value) => value.toLowerCase().includes(term))
  );
  const favorites = contacts.filter((c) => c.favorite);
  const emergency = contacts.filter((c) => c.emergency);

  $('list').innerHTML = results.map(cardHTML).join('') || `
    <div class="empty">
      <i class="bi bi-person-lines-fill"></i>
      <h3 class="h5 mt-3">No contacts found</h3>
      <p>${term ? 'Try a different search' : 'Click "Add Contact" to get started'}</p>
    </div>`;
  $('favorites').innerHTML = favorites.map((c) => miniHTML(c, 'fav')).join('') ||
    '<p class="empty mb-0">No favorites yet</p>';
  $('emergency').innerHTML = emergency.map((c) => miniHTML(c, 'emergency')).join('') ||
    '<p class="empty mb-0">No emergency contacts</p>';

  $('totalCount').textContent = $('subCount').textContent = contacts.length;
  $('favCount').textContent = favorites.length;
  $('emCount').textContent = emergency.length;
}

function openModal(contact) {
  form.reset();
  form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));

  editingId = contact ? contact.id : null;
  $('modalTitle').textContent = contact ? 'Edit Contact' : 'Add New Contact';

  photoData = contact?.photo || '';
  showPreview();

  if (contact) {
    $('address').value = contact.address || '';
    $('group').value = contact.group || '';
    $('notes').value = contact.notes || '';
    $('name').value = contact.name;
    $('phone').value = contact.phone;
    $('email').value = contact.email;
    $('favorite').checked = contact.favorite;
    $('isEmergency').checked = Boolean(contact.emergency);
  }
  modal.show();
}

function validate(data) {
  const rules = {
    name: /^[\p{L}\p{M} ]{2,50}$/u.test(data.name), 
    phone: /^01[0125]\d{8}$/.test(data.phone),
    email: data.email === '' || /^[^\s@"<>?&]+@[^\s@"<>?&]+\.[a-z]{2,}$/i.test(data.email),
  };

  for (const [field, valid] of Object.entries(rules)) {
    $(field).classList.toggle('is-invalid', !valid);
  }
  return Object.values(rules).every(Boolean);
}

$('addBtn').addEventListener('click', () => openModal());
$('search').addEventListener('input', render);

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const data = {
    name: $('name').value.trim(),
    phone: normalizePhone($('phone').value),
    email: $('email').value.trim(),
    address: $('address').value.trim(),
    group: $('group').value,
    notes: $('notes').value.trim(),
    photo: photoData,
    favorite: $('favorite').checked,
    emergency: $('isEmergency').checked,
  };
  if (!validate(data)) return;

  const duplicate = contacts.find((c) => c.phone === data.phone && c.id !== editingId);
  if (duplicate) {
    Swal.fire({ icon: 'error', title: 'Number already saved', text: `It belongs to ${duplicate.name}.` });
    return;
  }

  const isEdit = editingId !== null;
  const previous = [...contacts];
  if (isEdit) {
    contacts = contacts.map((c) => (c.id === editingId ? { ...c, ...data } : c));
  } else {
    contacts.push({ id: Date.now(), ...data });
  }

  if (!save()) {
    contacts = previous; 
    return;
  }
  render();
  modal.hide();
  toast(isEdit ? 'Contact updated' : 'Contact added');
});

document.querySelector('main').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-action]');
  if (!button) return;

  const id = Number(button.closest('[data-id]').dataset.id);
  const contact = contacts.find((c) => c.id === id);
  const { action } = button.dataset;

  if (action === 'edit') return openModal(contact);

  if (action === 'fav') {
    contact.favorite = !contact.favorite;
  }

  if (action === 'emergency') {
    contact.emergency = !contact.emergency;
  }

  if (action === 'delete') {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'Delete contact?',
      text: `${contact.name} will be removed permanently.`,
      showCancelButton: true,
      confirmButtonText: 'Delete',
      confirmButtonColor: '#dc3545',
    });
    if (!result.isConfirmed) return;
    contacts = contacts.filter((c) => c.id !== id);
  }

  save();
  render();
  if (action === 'delete') toast('Contact deleted');
});

render();
