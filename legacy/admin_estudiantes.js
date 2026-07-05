const API_BASE_URL = "/api";
let tablaCuerpo;

document.addEventListener('DOMContentLoaded', () => {
    tablaCuerpo = document.getElementById('tabla-estudiantes-cuerpo');
    cargarListaEstudiantes();
    cargarCarrerasEnSelect();
    inicializarEventosFormulario();
});

// 🔄 1. Cargar lista de estudiantes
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
        actualizarContadoresDinamicos(estudiantes);

        estudiantes.forEach((est) => {
            const tr = document.createElement('tr');
            
            const esActivo = est.estado === 'ACTIVO' || est.estado === 'activo' || est.estado === true;
            const badgeMatricula = esActivo
                ? `<span style="background: #d1fae5; color: #065f46; padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 0.8rem; border: 1px solid #a7f3d0;">ACTIVO</span>`
                : `<span style="background: #fee2e2; color: #991b1b; padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 0.8rem; border: 1px solid #fca5a5;">INACTIVO</span>`;

            // 💡 ID CLAVE: Usamos el usuario_id (el ID de la cuenta raíz)
            const idCorrecto = est.usuario_id || est.id;

            tr.innerHTML = `
                <td>${est.id}</td>
                <td>${est.cedula || '---'}</td>
                <td><strong>${est.nombre || 'Sin Nombre'}</strong></td>
                <td>${est.carrera || 'No Asignada'}</td>
                <td style="text-align: center;">${est.anio_semestre || 'No asignado'}</td>
                <td style="text-align: center;">${badgeMatricula}</td>
                <td style="text-align: center;">
                    <button style="background: #003366; color:white; border:none; padding: 6px 12px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:0.8rem;" onclick="gestionarAlumno('${idCorrecto}')">
                        <i class="fas fa-cog"></i> Gestionar
                    </button>
                    <button style="background: #ef4444; color:white; border:none; padding: 6px 10px; border-radius:4px; cursor:pointer; margin-left:5px; font-size:0.8rem;" onclick="eliminarEstudiante('${idCorrecto}')">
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

function actualizarContadoresDinamicos(estudiantes) {
    const totalEstudiantes = estudiantes.length;
    const activos = estudiantes.filter(e => e.estado === 'ACTIVO' || e.estado === 'activo' || e.estado === true).length;

    const kpiTotalElement = document.getElementById('count-total-estudiantes');
    const kpiActivosElement = document.getElementById('count-activos-estudiantes');

    if (kpiTotalElement) kpiTotalElement.innerText = totalEstudiantes;
    if (kpiActivosElement) kpiActivosElement.innerText = activos;
}

// 🎓 2. Cargar las carreras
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
        console.error("❌ Error al estirar carreras:", error);
    }
}

// 🛠️ 3. Guardar Cambios de Edición (PUT)
function inicializarEventosFormulario() {
    const formRegistro = document.getElementById('form-registro-estudiante');
    if (formRegistro) {
        formRegistro.addEventListener('submit', async (e) => {
            e.preventDefault();

            const inputId = document.getElementById('est-id');
            const selectCarrera = document.getElementById('est-carrera');
            const selectSemestre = document.getElementById('est-semestre');
            const selectEstado = document.getElementById('est-estado');

            if (!inputId || !inputId.value) {
                alert("Por favor, seleccione un estudiante de la lista usando el botón 'Gestionar'.");
                return;
            }

            const datos = {
                usuario_id: parseInt(inputId.value, 10), 
                carrera_id: selectCarrera.value ? parseInt(selectCarrera.value, 10) : null, 
                semestre: selectSemestre.value ? parseInt(selectSemestre.value, 10) : null,
                estado: selectEstado.value
            };

            try {
                const respuesta = await fetch(`${API_BASE_URL}/admin/actualizar_matricula`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(datos)
                });

                if (respuesta.ok) {
                    alert("¡Situación académica actualizada con éxito!");
                    document.getElementById('modal-estudiante').style.display = 'none';
                    formRegistro.reset();
                    cargarListaEstudiantes();
                } else {
                    const resultado = await respuesta.json().catch(() => ({ error: 'Error desconocido.' }));
                    alert("Error al actualizar: " + (resultado.error || 'No se pudo guardar los cambios.'));
                }
            } catch (error) {
                console.error("Error en la conexión:", error);
                alert("No se pudo conectar con el backend.");
            }
        });
    }
}

// 🗑️ Modificación de la función de eliminación (Para la Opción B)
window.eliminarEstudiante = async (idUsuario) => {
    if (confirm("⚠️ ¿Estás seguro de que deseas ELIMINAR COMPLETAMENTE a este estudiante?\nSe borrará su matrícula y su cuenta de acceso, por lo que YA NO podrá ingresar al sistema.")) {
        try {
            const respuesta = await fetch(`${API_BASE_URL}/admin/eliminar_estudiante/${idUsuario}`, {
                method: 'DELETE'
            });

            const resultado = await respuesta.json();

            if (respuesta.ok) {
                alert(resultado.mensaje || "Estudiante removido del sistema.");
                cargarListaEstudiantes(); // Recarga la grilla visual al instante
            } else {
                alert("No se pudo eliminar: " + resultado.mensaje);
            }
        } catch (error) {
            console.error("Error al eliminar estudiante:", error);
            alert("Error de conexión con el servidor.");
        }
    }
};

window.depurarAlumnosInactivos = async () => {
    if (confirm("¿Deseas escanear y borrar definitivamente a los alumnos que lleven más de 6 meses inactivos en el sistema?")) {
        try {
            const respuesta = await fetch(`${API_BASE_URL}/admin/limpiar_inactivos_antiguos`, {
                method: 'DELETE'
            });
            const resultado = await respuesta.json();
            alert(resultado.mensaje);
            cargarListaEstudiantes();
        } catch (error) {
            console.error("Error al depurar inactivos:", error);
        }
    }
};

// 🔍 5. Buscador
window.filtrarEstudiantes = () => {
    if (!tablaCuerpo) return;
    const texto = document.getElementById('buscar-alumno').value.toLowerCase();
    const filas = tablaCuerpo.getElementsByTagName('tr');
    for (let i = 0; i < filas.length; i++) {
        const textoFila = filas[i].textContent.toLowerCase();
        filas[i].style.display = textoFila.includes(texto) ? '' : 'none';
    }
};

// ⚙️ 6. Botón Gestionar
window.gestionarAlumno = async (id) => {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/admin/obtener_estudiantes`);
        if (!respuesta.ok) throw new Error("Error de comunicación");
        
        const estudiantes = await respuesta.json();
        const alumnoSelec = estudiantes.find(e => e.usuario_id == id || e.id == id);
        
        if (alumnoSelec) {
            document.getElementById('modal-estudiante').style.display = 'flex';
            
            // Seteamos el ID correcto (el usuario_id)
            document.getElementById('est-id').value = alumnoSelec.usuario_id || alumnoSelec.id;
            document.getElementById('est-cedula').value = alumnoSelec.cedula || '---';
            document.getElementById('est-nombre').value = alumnoSelec.nombre || '';
            document.getElementById('est-carrera').value = alumnoSelec.carrera_id || '';
            document.getElementById('est-semestre').value = alumnoSelec.anio_semestre || '';
            
            const esActivo = alumnoSelec.estado === 'ACTIVO' || alumnoSelec.estado === 'activo' || alumnoSelec.estado === true;
            document.getElementById('est-estado').value = esActivo ? 'ACTIVO' : 'INACTIVO';
        }
    } catch (error) {
        console.error("Error al gestionar el alumno:", error);
        alert("❌ No se pudo cargar los datos del estudiante.");
    }
};