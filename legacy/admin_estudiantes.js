const API_BASE_URL = "/api";
let tablaCuerpo;

document.addEventListener('DOMContentLoaded', () => {
    // Inicializamos la variable de la tabla una vez que el DOM esté listo
    tablaCuerpo = document.getElementById('tabla-estudiantes-cuerpo');
    
    // Ejecutamos las funciones principales
    cargarListaEstudiantes();
    cargarCarrerasEnSelect();
    inicializarEventosFormulario();
});

// 🔄 1. Cargar lista de estudiantes y actualizar contadores desde la BD
async function cargarListaEstudiantes() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/admin/obtener_estudiantes`);
        const estudiantes = await respuesta.json();

        if (!tablaCuerpo) return;

        if (!respuesta.ok || estudiantes.length === 0) {
            tablaCuerpo.innerHTML = `<tr><td colspan="7" class="estado-carga">No hay estudiantes registrados en el sistema todavía.</td></tr>`;
            actualizarContadoresDinamicos([]);
            return;
        }

        tablaCuerpo.innerHTML = "";

        // Actualización matemática de las tarjetas superiores
        actualizarContadoresDinamicos(estudiantes);

        estudiantes.forEach((est, index) => {
            const tr = document.createElement('tr');
            
            // Renderizado de badges de estado dinámicos (Sincronizado con el estado en mayúsculas del backend)
            const esActivo = est.estado === 'ACTIVO' || est.estado === 'activo' || est.estado === true;
            const badgeMatricula = esActivo
                ? `<span style="background: #d1fae5; color: #065f46; padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 0.8rem; border: 1px solid #a7f3d0;">ACTIVO</span>`
                : `<span style="background: #fee2e2; color: #991b1b; padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 0.8rem; border: 1px solid #fca5a5;">INACTIVO</span>`;

            tr.innerHTML = `
                <td>${est.id}</td>
                <td>${est.cedula || '---'}</td>
                <td><strong>${est.nombre}</strong></td>
                <td>${est.carrera || 'No Asignada'}</td>
                <td style="text-align: center;">${est.anio_semestre || 'No Asignado'}</td>
                <td style="text-align: center;">${badgeMatricula}</td>
                <td style="text-align: center;">
                    <button style="background: #003366; color:white; border:none; padding: 6px 12px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:0.8rem;" onclick="gestionarAlumno('${est.id}')">
                        <i class="fas fa-cog"></i> Gestionar
                    </button>
                    <button style="background: #ef4444; color:white; border:none; padding: 6px 10px; border-radius:4px; cursor:pointer; margin-left:5px; font-size:0.8rem;" onclick="eliminarEstudiante('${est.id}')">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            `;
            tablaCuerpo.appendChild(tr);
        });
    } catch (error) {
        console.error("Error al cargar estudiantes:", error);
        if (tablaCuerpo) {
            tablaCuerpo.innerHTML = `<tr><td colspan="7" class="estado-carga" style="color:red;">⚠️ Error de conexión al sincronizar la base de datos.</td></tr>`;
        }
    }
}

// 📊 2. Calcular indicadores (Corregido para apuntar a tus elementos reales del HTML)
function actualizarContadoresDinamicos(estudiantes) {
    const totalEstudiantes = estudiantes.length;
    const activos = estudiantes.filter(e => e.estado === 'ACTIVO' || e.estado === 'activo' || e.estado === true).length;

    // Vinculados con las tarjetas de tu captura de pantalla
    const kpiTotalElement = document.getElementById('count-total-estudiantes');
    const kpiActivosElement = document.getElementById('count-activos-estudiantes');

    if (kpiTotalElement) kpiTotalElement.innerText = totalEstudiantes;
    if (kpiActivosElement) kpiActivosElement.innerText = activos;
}

// 🎓 3. Cargar las carreras dinámicamente desde PostgreSQL al Select
async function cargarCarrerasEnSelect() {
    const selectCarrera = document.getElementById('est-carrera');
    if (!selectCarrera) return;

    try {
        const respuesta = await fetch(`${API_BASE_URL}/admin/obtener_carreras`);
        if (respuesta.ok) {
            const carreras = await respuesta.json();
            
            selectCarrera.innerHTML = '<option value="">-- Seleccionar Carrera --</option>';
            
            carreras.forEach(carrera => {
                const option = document.createElement('option');
                option.value = carrera.id;
                option.textContent = carrera.nombre.toUpperCase();
                selectCarrera.appendChild(option);
            });
        }
    } catch (error) {
        console.error("❌ Error al estirar carreras para el select:", error);
    }
}

// ➕ 4. Procesar y guardar el formulario de matrícula
function inicializarEventosFormulario() {
    const formRegistro = document.getElementById('form-registro-estudiante');
    if (formRegistro) {
        formRegistro.addEventListener('submit', async (e) => {
            e.preventDefault();

            const datos = {
                cedula: document.getElementById('est-cedula').value.trim(),
                nombre: document.getElementById('est-nombre').value.trim().toUpperCase(),
                carrera_id: document.getElementById('est-carrera').value, 
                estado: document.getElementById('est-estado').value
            };

            try {
                const respuesta = await fetch(`${API_BASE_URL}/admin/registrar_estudiante`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(datos)
                });

                const resultado = await respuesta.json();

                if (respuesta.ok) {
                    alert("¡Matrícula guardada con éxito en PostgreSQL!");
                    if (typeof window.cerrarModal === 'function') {
                        window.cerrarModal(); 
                    } else {
                        const modal = document.getElementById('modal-estudiante');
                        if (modal) modal.style.display = 'none';
                    }
                    formRegistro.reset();
                    cargarListaEstudiantes();
                } else {
                    alert("Error del servidor: " + resultado.mensaje);
                }
            } catch (error) {
                console.error("Error al enviar el formulario:", error);
                alert("No se pudo conectar con el backend para guardar.");
            }
        });
    }
}

// 🗑️ 5. Eliminar/Anular matrícula de la base de datos
window.eliminarEstudiante = async (idUsuario) => {
    if (confirm("¿Estás seguro de que deseas anular y eliminar la matrícula de este estudiante?")) {
        try {
            const respuesta = await fetch(`${API_BASE_URL}/admin/eliminar_estudiante/${idUsuario}`, {
                method: 'DELETE'
            });

            if (respuesta.ok) {
                alert("Matrícula removida correctamente de la base de datos.");
                cargarListaEstudiantes();
            } else {
                alert("El servidor no permitió eliminar la matrícula.");
            }
        } catch (error) {
            console.error("Error al eliminar estudiante:", error);
            alert("Error de red al intentar eliminar.");
        }
    }
};

// 🔍 6. Buscador en tiempo real
window.filtrarEstudiantes = () => {
    if (!tablaCuerpo) return;
    const texto = document.getElementById('buscar-alumno').value.toLowerCase();
    const filas = tablaCuerpo.getElementsByTagName('tr');

    for (let i = 0; i < filas.length; i++) {
        const textoFila = filas[i].textContent.toLowerCase();
        filas[i].style.display = textoFila.includes(texto) ? '' : 'none';
    }
};

// ⚙️ 7. BOTÓN GESTIONAR FUNCIONAL (Sincronizado y activo)
window.gestionarAlumno = async (id) => {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/admin/obtener_estudiantes`);
        if (!respuesta.ok) throw new Error("Error de comunicación");
        
        const estudiantes = await respuesta.json();
        const alumnoSelec = estudiantes.find(e => e.id == id);
        
        if (alumnoSelec) {
            alert(`Panel de Gestión Académica:\n\n` +
                  `• ID Sistema: ${alumnoSelec.id}\n` +
                  `• Alumno: ${alumnoSelec.nombre}\n` +
                  `• Especialidad: ${alumnoSelec.carrera}\n` +
                  `• Cursado: ${alumnoSelec.anio_semestre}\n` +
                  `• Estado de Matrícula: ${alumnoSelec.estado}`);
        }
    } catch (error) {
        console.error("Error al gestionar el alumno:", error);
        alert("❌ No se pudo conectar con el servidor para gestionar al estudiante.");
    }
};