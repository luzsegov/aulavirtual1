const API_BASE_URL = "/api";
let listaMatriculasGlobal = [];

document.addEventListener('DOMContentLoaded', () => {
    cargarHistorialMatriculas();
    cargarCombosModal();
    inicializarEventosFormulario();
});

// 🔄 1. Traer registros vinculados desde la BD
async function cargarHistorialMatriculas() {
    try {
        const res = await fetch(`${API_BASE_URL}/admin/obtener_matriculas`);
        if (!res.ok) throw new Error("Error en peticion de matriculas");
        
        listaMatriculasGlobal = await res.json();
        renderizarTablaMatriculas();
    } catch (error) {
        console.error("❌ Error al procesar listado:", error);
    }
}

// 📊 2. Renderizar filas e inyectar el total al KPI
function renderizarTablaMatriculas() {
    const tbody = document.getElementById('tabla-matriculas-cuerpo');
    if (!tbody) return;
    tbody.innerHTML = "";

    const totalMatriculados = listaMatriculasGlobal.length;
    document.getElementById('kpi-total-matriculados').innerText = `${totalMatriculados} Alumnos`;

    if (totalMatriculados === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:#94a3b8;">No se registran alumnos matriculados.</td></tr>`;
        return;
    }

    listaMatriculasGlobal.forEach((m, indice) => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = "1px solid #e2e8f0";

        tr.innerHTML = `
            <td style="padding: 12px; color: #64748b;"><strong>${totalMatriculados - indice}</strong></td>
            <td style="padding: 12px;">${m.fecha}</td>
            <td style="padding: 12px; text-transform: uppercase;"><strong>${m.estudiante}</strong></td>
            <td style="padding: 12px; color: #475569;">${m.carrera || 'General / Común'}</td>
            <td style="padding: 12px; text-align:center;">
                <span style="background: #ecfdf5; color: #065f46; padding: 4px 10px; border-radius: 12px; font-size: 0.75rem; font-weight: bold; border: 1px solid #a7f3d0;">
                    ${m.estado || 'Activo'}
                </span>
            </td>
            <td style="padding: 12px; text-align:center;">
                <button onclick="eliminarMatricula('${m.id}')" style="background:#ef4444; color:white; border:none; padding:6px 12px; border-radius:4px; cursor:pointer; font-size:0.8rem;">
                    <i class="fas fa-user-minus"></i> Dar de Baja
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 👥 3. Llenar selectores de Alumnos y Carreras en paralelo
async function cargarCombosModal() {
    try {
        // Cargar alumnos
        const resAlumnos = await fetch(`${API_BASE_URL}/admin/obtener_estudiantes_completo`);
        if (resAlumnos.ok) {
            const data = await resAlumnos.json();
            document.getElementById('matricula-estudiante').innerHTML = 
                '<option value="">-- Seleccionar Alumno --</option>' + 
                data.map(e => `<option value="${e.id}">${e.nombre.toUpperCase()}</option>`).join('');
        }

        // Cargar carreras (usando tu endpoint existente)
        const resCarreras = await fetch(`${API_BASE_URL}/admin/obtener_carreras`);
        if (resCarreras.ok) {
            const data = await resCarreras.json();
            document.getElementById('matricula-carrera').innerHTML = 
                '<option value="">-- Seleccionar Carrera --</option>' + 
                data.map(c => `<option value="${c.id}">${c.nombre.toUpperCase()}</option>`).join('');
        }
    } catch (error) {
        console.error("Error al poblar selectores del modal:", error);
    }
}

// 🔓 4. Control del Modal emergente
window.abrirModalMatricula = () => { document.getElementById('modal-matricula').style.display = 'flex'; };
window.cerrarModalMatricula = () => {
    document.getElementById('modal-matricula').style.display = 'none';
    document.getElementById('form-registro-matricula').reset();
};

// 💾 5. Guardar la matrícula en la BD
function inicializarEventosFormulario() {
    const form = document.getElementById('form-registro-matricula');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            usuario_id: document.getElementById('matricula-estudiante').value,
            carrera_id: document.getElementById('matricula-carrera').value,
            semestre: document.getElementById('matricula-semestre').value
        };

        try {
            const res = await fetch(`${API_BASE_URL}/admin/registrar_matricula`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                cerrarModalMatricula();
                cargarHistorialMatriculas();
            } else {
                alert("❌ No se pudo completar el registro.");
            }
        } catch (error) {
            console.error("Error al procesar alta:", error);
        }
    });
}

// 🗑️ 6. Remover de la lista
window.eliminarMatricula = async (id) => {
    if (confirm("¿Estás seguro de remover esta matrícula? Se descontará del conteo total.")) {
        try {
            const res = await fetch(`${API_BASE_URL}/admin/eliminar_matricula/${id}`, { method: 'DELETE' });
            if (res.ok) cargarHistorialMatriculas();
        } catch (error) {
            console.error(error);
        }
    }
};

// 🔍 7. Buscador interactivo
window.filtrarMatriculas = () => {
    const txt = document.getElementById('buscar-matricula').value.toLowerCase();
    const filas = document.querySelectorAll('#tabla-matriculas-cuerpo tr');
    filas.forEach(f => {
        if(f.cells.length < 4) return;
        const coincide = f.cells[2].innerText.toLowerCase().includes(txt) || f.cells[3].innerText.toLowerCase().includes(txt);
        f.style.display = coincide ? '' : 'none';
    });
};