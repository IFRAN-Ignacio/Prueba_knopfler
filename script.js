const STORAGE_KEY = 'notas';
const TAGS_VISIBLES = 10;

let notaActivaId = null;
let tagActivo = null;
let queryBusqueda = '';
let autosaveTimer = null;
let modo = 'lectura'; // 'lectura' | 'escritura'
let tagsExpandidos = false;

marked.setOptions({ breaks: true, gfm: true });

// Storage

function getNotas() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function guardarNotas(notas) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notas));
}

// CRUD

function crearNota() {
  const notas = getNotas();
  const ahora = Date.now();
  const nueva = {
    id: crypto.randomUUID(),
    title: 'Sin título',
    content: '',
    tags: [],
    createdAt: ahora,
    updatedAt: ahora
  };
  notas.unshift(nueva);
  guardarNotas(notas);
  notaActivaId = nueva.id;
  modo = 'escritura';
  render();
  document.getElementById('input-titulo').focus();
}

function actualizarNota(id, cambios) {
  const notas = getNotas();
  const i = notas.findIndex(n => n.id === id);
  if (i === -1) return;
  notas[i] = { ...notas[i], ...cambios, updatedAt: Date.now() };
  guardarNotas(notas);
}

function borrarNota(id) {
  const notas = getNotas().filter(n => n.id !== id);
  guardarNotas(notas);
  if (notaActivaId === id) notaActivaId = null;
  render();
}

// Filtros

function getTagsUnicos() {
  const set = new Set();
  getNotas().forEach(n => n.tags.forEach(t => set.add(t)));
  return [...set].sort();
}

function filtrarNotas() {
  const q = queryBusqueda.trim();
  return getNotas().filter(n => {
    const matchTag = !tagActivo || n.tags.includes(tagActivo);
    const matchQuery = !q || n.title.includes(q);
    return matchTag && matchQuery;
  });
}

// Render

function renderListaNotas() {
  const cont = document.getElementById('lista-notas');
  const notas = filtrarNotas();

  if (notas.length === 0) {
    cont.innerHTML = '<p class="vacio">no hay notas</p>';
    return;
  }

  cont.innerHTML = notas.map(n => `
    <div class="nota-item ${n.id === notaActivaId ? 'activa' : ''}" data-id="${n.id}">
      <div class="nota-titulo">${escapeHtml(n.title || 'Sin título')}</div>
      <div class="nota-tags">${n.tags.map(t => `<span class="tag-mini">${escapeHtml(t)}</span>`).join('')}</div>
    </div>
  `).join('');

  cont.querySelectorAll('.nota-item').forEach(el => {
    el.addEventListener('click', () => {
      notaActivaId = el.dataset.id;
      modo = 'lectura';
      render();
    });
  });
}

function renderTags() {
  const cont = document.getElementById('lista-tags');
  const tags = getTagsUnicos();

  if (tags.length === 0) {
    cont.innerHTML = '';
    return;
  }

  const mostrarTodos = tagsExpandidos || tags.length <= TAGS_VISIBLES;
  const visibles = mostrarTodos ? tags : tags.slice(0, TAGS_VISIBLES);

  let html = visibles.map(t => `
    <span class="tag ${t === tagActivo ? 'activo' : ''}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>
  `).join('');

  if (tags.length > TAGS_VISIBLES) {
    if (tagsExpandidos) {
      html += `<span class="tag tag-toggle" data-toggle="contraer">ver menos</span>`;
    } else {
      const restantes = tags.length - TAGS_VISIBLES;
      html += `<span class="tag tag-toggle" data-toggle="expandir">+${restantes} más</span>`;
    }
  }

  cont.innerHTML = html;

  cont.querySelectorAll('.tag').forEach(el => {
    el.addEventListener('click', () => {
      if (el.dataset.toggle) {
        tagsExpandidos = el.dataset.toggle === 'expandir';
        renderTags();
        return;
      }
      tagActivo = (tagActivo === el.dataset.tag) ? null : el.dataset.tag;
      render();
    });
  });
}

function renderEditor() {
  const editorArea = document.getElementById('editor-area');
  const inputTitulo = document.getElementById('input-titulo');
  const inputTags = document.getElementById('input-tags');
  const textarea = document.getElementById('editor');
  const preview = document.getElementById('preview');
  const btnModo = document.getElementById('btn-modo');

  const nota = getNotas().find(n => n.id === notaActivaId);

  editorArea.classList.remove('modo-vacio', 'modo-escritura', 'modo-lectura');

  if (!nota) {
    editorArea.classList.add('modo-vacio');
    inputTitulo.value = '';
    inputTags.value = '';
    textarea.value = '';
    preview.innerHTML = '';
    return;
  }

  editorArea.classList.add(`modo-${modo}`);
  inputTitulo.value = nota.title;
  inputTags.value = nota.tags.join(', ');
  textarea.value = nota.content;
  preview.innerHTML = marked.parse(nota.content || '');
  btnModo.textContent = modo === 'escritura' ? 'guardar' : 'editar';
}

function render() {
  renderListaNotas();
  renderTags();
  renderEditor();
}

// Autosave

function programarAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    if (!notaActivaId) return;
    const titulo = document.getElementById('input-titulo').value;
    const tagsRaw = document.getElementById('input-tags').value;
    const contenido = document.getElementById('editor').value;
    const tags = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);
    actualizarNota(notaActivaId, { title: titulo, content: contenido, tags });
    renderListaNotas();
    renderTags();
  }, 500);
}

// Util

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Init

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-nueva').addEventListener('click', crearNota);

  document.getElementById('btn-cerrar').addEventListener('click', () => {
    notaActivaId = null;
    render();
  });

  document.getElementById('btn-borrar').addEventListener('click', () => {
    if (notaActivaId && confirm('¿Borrar esta nota?')) borrarNota(notaActivaId);
  });

  document.getElementById('btn-modo').addEventListener('click', () => {
    if (!notaActivaId) return;
    modo = modo === 'escritura' ? 'lectura' : 'escritura';
    render();
    if (modo === 'escritura') document.getElementById('editor').focus();
  });

  document.getElementById('input-busqueda').addEventListener('input', e => {
    queryBusqueda = e.target.value;
    renderListaNotas();
  });

  ['input-titulo', 'input-tags', 'editor'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
      if (id === 'editor') {
        document.getElementById('preview').innerHTML = marked.parse(document.getElementById('editor').value || '');
      }
      programarAutosave();
    });
  });

  notaActivaId = null;
  render();

  window.addEventListener("beforeunload", () => {
  if (!notaActivaId) return;

  const titulo = document.getElementById("input-titulo").value;
  const tagsRaw = document.getElementById("input-tags").value;
  const contenido = document.getElementById("editor").value;

  const tags = tagsRaw
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);

  actualizarNota(notaActivaId, {
    title: titulo,
    content: contenido,
    tags
  });
});
});
