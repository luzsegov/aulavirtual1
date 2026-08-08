const API_BASE_URL = "/api";
let listaMatriculasGlobal = [];

document.addEventListener('DOMContentLoaded', () => {
    cargarHistorialMatriculas();
    cargarFiltroCarreras();
});

// 🔄 1. Traer registros filtrados o completos desde la BD
async function cargarHistorialMatriculas() {
    try {
        const carreraSelect = document.getElementById('filtro-carrera');
        const carreraId = carreraSelect ? carreraSelect.value : '';

        const url = carreraId 
            ? `${API_BASE_URL}/admin/obtener_matriculas?carrera_id=${carreraId}`
            : `${API_BASE_URL}/admin/obtener_matriculas`;

        const res = await fetch(url);
        if (!res.ok) throw new Error("Error en petición de matrículas");
        
        listaMatriculasGlobal = await res.json();
        renderizarTablaMatriculas();
    } catch (error) {
        console.error("❌ Error al procesar listado:", error);
    }
}

// 📊 2. Renderizar filas (C.I. N°, Nombre y Carrera) e inyectar al KPI
function renderizarTablaMatriculas() {
    const tbody = document.getElementById('tabla-matriculas-cuerpo');
    if (!tbody) return;
    tbody.innerHTML = "";

    const totalMatriculados = listaMatriculasGlobal.length;
    const kpiElement = document.getElementById('kpi-total-matriculados');
    if (kpiElement) {
        kpiElement.innerText = `${totalMatriculados} Alumnos`;
    }

    if (totalMatriculados === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" style="text-align:center; padding:20px; color:#94a3b8;">
                    No se registran alumnos en la carrera seleccionada.
                </td>
            </tr>
        `;
        return;
    }

    listaMatriculasGlobal.forEach((m) => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = "1px solid #e2e8f0";

        tr.innerHTML = `
            <td style="padding: 12px; font-weight: 600; color: #0f172a;">${m.cedula || 'S/N'}</td>
            <td style="padding: 12px; text-transform: uppercase;"><strong>${m.estudiante}</strong></td>
            <td style="padding: 12px; color: #475569;">${m.carrera || 'Sin Asignar'}</td>
        `;
        tbody.appendChild(tr);
    });
}

// 🎯 3. Evento para filtrar la tabla cuando cambia la carrera elegida
window.cargarMatriculasPorCarrera = () => {
    cargarHistorialMatriculas();
};

// 🎓 4. Cargar las opciones del selector de carreras
async function cargarFiltroCarreras() {
    try {
        const resCarreras = await fetch(`${API_BASE_URL}/admin/obtener_carreras`);
        if (resCarreras.ok) {
            const data = await resCarreras.json();
            const comboFiltroCarrera = document.getElementById('filtro-carrera');
            if (comboFiltroCarrera) {
                comboFiltroCarrera.innerHTML = 
                    '<option value="">-- Todas las Carreras / Especialidades --</option>' + 
                    data.map(c => `<option value="${c.id}">${c.nombre.toUpperCase()}</option>`).join('');
            }
        }
    } catch (error) {
        console.error("Error al poblar selector de carreras:", error);
    }
}