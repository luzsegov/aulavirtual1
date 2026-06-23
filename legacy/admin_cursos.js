const API_BASE_URL = "/api";
let tablaCursosCuerpo;
let listaCursosGlobal = [];

document.addEventListener('DOMContentLoaded', () => {
    tablaCursosCuerpo = document.getElementById('tabla-cursos-cuerpo');
    
    cargarListaCursos();
    cargarCarrerasEnSelect();
    cargarProfesoresEnSelect();
    inicializarEventosFormulario();
});

// 🔄 1. Cargar Datos en la Tabla desde la Base de Datos
async function cargarListaCursos() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/admin/obtener_cursos`);
        if (!respuesta.ok) throw new Error("Fallo en la respuesta del servidor");
        
        listaCursosGlobal = await respuesta.json();

        if (!tablaCursosCuerpo) return;

        // Corregido a colspan="6" porque removimos "Acta" y "Turno"
        if (listaCursosGlobal.length === 0) {
            tablaCursosCuerpo.innerHTML = `<tr><td colspan="6" class="estado-carga">No existen asignaciones de materias registradas en el sistema.</td></tr>`;
            actualizarContadores(0);
            return;
        }

        tablaCursosCuerpo.innerHTML = "";

        listaCursosGlobal.forEach((curso) => {
    const tr = document.createElement('tr');
    
    // Badge fijo visual (ya no depende de curso.estado)
    const badgeEstado = `<span style="background: #d1fae5; color: #065f46; padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 0.8rem;">ACTIVO</span>`;
    const semestreVisual = curso.semestre ? `${curso.semestre}° Semestre` : '---';

    tr.innerHTML = `
        <td><strong>${curso.materia.toUpperCase()}</strong></td>
        <td><i class="fas fa-user-tie"></i> ${curso.profesor || 'No Asignado'}</td>
        <td>${curso.carrera || 'No Asignada'}</td>
        <td>${semestreVisual}</td> 
        <td>${badgeEstado}</td>
        <td>
            <button style="background: #003366; color:white; border:none; padding: 6px 10px; border-radius:4px; cursor:pointer; font-size:0.8rem; font-weight:bold;" onclick="prepararEdicionCurso('${curso.id}')">
                <i class="fas fa-edit"></i> Editar
            </button>
            <button style="background: #ef4444; color:white; border:none; padding: 6px 10px; border-radius:4px; cursor:pointer; margin-left:5px; font-size:0.8rem; font-weight:bold;" onclick="eliminarCurso('${curso.id}')">
                <i class="fas fa-trash-alt"></i> Borrar
            </button>
        </td>
    `;
    tablaCursosCuerpo.appendChild(tr);
});

        actualizarContadores(listaCursosGlobal.length);

    } catch (error) {
        console.error("❌ Error al renderizar la tabla:", error);
        if (tablaCursosCuerpo) {
            tablaCursosCuerpo.innerHTML = `<tr><td colspan="6" class="estado-carga" style="color:red;">⚠️ Error de conexión con el servidor de datos.</td></tr>`;
        }
    }
}

function actualizarContadores(total) {
    if (document.getElementById('kpi-total-cursos')) document.getElementById('kpi-total-cursos').innerText = total;
}

// 🎓 2. Cargar datos en los Comboboxes desde la BD
async function cargarCarrerasEnSelect() {
    const s = document.getElementById('curso-carrera'); if (!s) return;
    try {
        const res = await fetch(`${API_BASE_URL}/admin/obtener_carreras`);
        if (res.ok) {
            const data = await res.json();
            s.innerHTML = '<option value="">-- Seleccionar Carrera --</option>';
            data.forEach(c => { s.innerHTML += `<option value="${c.id}">${c.nombre.toUpperCase()}</option>`; });
        }
    } catch (e) { console.error("Error cargando carreras:", e); }
}

async function cargarProfesoresEnSelect() {
    const s = document.getElementById('curso-profesor'); 
    if (!s) return;
    
    try {
        const res = await fetch(`${API_BASE_URL}/admin/obtener_docentes`);
        if (res.ok) {
            const data = await res.json();
    
            const opciones = data.map(d => 
                `<option value="${d.id}">${d.nombre.toUpperCase()}</option>`
            ).join('');
            
            s.innerHTML = '<option value="">-- Seleccionar Docente Responsable --</option>' + opciones;
        } else {
            console.error("❌ Código de respuesta del servidor no válido para docentes");
            s.innerHTML = '<option value="">-- Error al cargar docentes --</option>';
        }
    } catch (e) { 
        console.error("❌ Error en la petición de cargar docentes:", e); 
        s.innerHTML = '<option value="">-- Error de conexión --</option>';
    }
}

// ✍️ 3. Cargar datos del elemento seleccionado en los inputs para Editar
window.prepararEdicionCurso = (id) => {
    const curso = listaCursosGlobal.find(c => c.id.toString() === id.toString());
    if (!curso) {
        console.error("❌ No se encontró el curso con ID:", id);
        return;
    }
    document.getElementById('modal-titulo').innerHTML = `<i class="fas fa-edit"></i> Editar Asignación`;
    document.getElementById('curso-id-edicion').value = curso.id;
    document.getElementById('curso-materia').value = curso.materia || "";
    document.getElementById('curso-semestre').value = curso.semestre || "";
    document.getElementById('curso-profesor').value = curso.docente_id ? curso.docente_id.toString() : ""; 
    document.getElementById('curso-carrera').value = curso.carrera_id ? curso.carrera_id.toString() : "";

    document.getElementById('modal-curso').style.display = 'flex';
};

// 💾 4. Guardar o Actualizar los Datos de Forma Dinámica
function inicializarEventosFormulario() {
    const form = document.getElementById('form-registro-curso');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const idEdicion = document.getElementById('curso-id-edicion').value;
        const inputSemestre = document.getElementById('curso-semestre').value;

        // Armamos el objeto enviando exactamente "docente_id" y removiendo el "turno" por completo
        const datos = {
            materia: document.getElementById('curso-materia').value.trim().toUpperCase(),
            carrera_id: document.getElementById('curso-carrera').value,
            docente_id: document.getElementById('curso-profesor').value,
            semestre: inputSemestre ? parseInt(inputSemestre, 10) : null
        };

        const url = idEdicion ? `${API_BASE_URL}/admin/actualizar_curso/${idEdicion}` : `${API_BASE_URL}/admin/registrar_curso`;
        const method = idEdicion ? 'PUT' : 'POST';

        try {
            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos)
            });

            if (res.ok) {
                alert(idEdicion ? "¡Asignación actualizada con éxito!" : "¡Nueva asignación guardada!");
                cerrarModalCurso();
                cargarListaCursos();
            } else {
                alert("Ocurrió un inconveniente al procesar los datos en el servidor.");
            }
        } catch (err) { 
            console.error("❌ Error detectado en el envío del formulario:", err); 
        }
    });
}

// 🗑️ 5. Borrado Físico de Asignación
window.eliminarCurso = async (id) => {
    if (confirm("¿Está seguro de que desea eliminar de forma permanente esta asignación académica?")) {
        try {
            const res = await fetch(`${API_BASE_URL}/admin/eliminar_curso/${id}`, { method: 'DELETE' });
            if (res.ok) {
                alert("Asignación eliminada de la base de datos.");
                cargarListaCursos();
            }
        } catch (e) { console.error("Error en delete:", e); }
    }
};

// 🔍 6. Filtrar/Buscar en la Tabla
window.filtrarCursos = () => {
    const texto = document.getElementById('buscar-curso').value.toLowerCase();
    const filas = tablaCursosCuerpo.getElementsByTagName('tr');
    for (let i = 0; i < filas.length; i++) {
        filas[i].style.display = filas[i].textContent.toLowerCase().includes(texto) ? '' : 'none';
    }
};

window.abrirModalCurso = () => {
    document.getElementById('modal-titulo').innerHTML = `<i class="fas fa-plus-circle"></i> Registrar Nueva Asignación`;
    document.getElementById('curso-id-edicion').value = "";
    document.getElementById('form-registro-curso').reset();
    document.getElementById('modal-curso').style.display = 'flex';
};

window.cerrarModalCurso = () => { document.getElementById('modal-curso').style.display = 'none'; };