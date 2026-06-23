// Configuración base de conexión (Ajusta si usas otra variable global)
const API_BASE_URL = "http://localhost:3000/api";

// Capturamos los parámetros de la URL (?materia_id=X)
const valoresUrl = window.location.search;
const parametrosUrl = new URLSearchParams(valoresUrl);
const materiaId = parametrosUrl.get('id');

// Recuperamos el usuario logueado desde la sesión o localStorage
const usuarioId = localStorage.getItem('usuario_id') || 1; // ID experimental por defecto

// Elementos de la interfaz
const contenedorTareas = document.getElementById('contenedor-tareas-alumno');
const archivoInput = document.getElementById('archivo-entrega');
const vistaPrevia = document.getElementById('vista-previa-archivo');
const nombreArchivoSel = document.getElementById('nombre-archivo-seleccionado');

let tareasMateria = [];

// Al iniciar la pantalla
document.addEventListener('DOMContentLoaded', () => {
    if (!materiaId) {
        contenedorTareas.innerHTML = `<p class="no-tasks">⚠️ Error: No se especificó ninguna asignatura de origen.</p>`;
        return;
    }
    cargarDatosYAsignaturas();
    configurarEscuchaArchivo();
});

// 1. Obtener la información de la malla y sus guías de trabajo
async function cargarDatosYAsignaturas() {
    try {
        // Consultamos la ruta que te trae las guías creadas por el docente
        // (Usa la misma que lee el panel del docente o una adaptada para alumnos)
        const respuesta = await fetch(`${API_BASE_URL}/obtener_panel_docente?materia_id=${materiaId}&usuario_id=${usuarioId}`);
        if (!respuesta.ok) throw new Error("Error en respuesta HTTP");

        const datos = await respuesta.json();
        tareasMateria = Array.isArray(datos) ? datos : (datos.tareas || []);
        
        // Renderizamos los encabezados informativos si hay datos
        if (tareasMateria.length > 0) {
            document.getElementById('nombre-materia-header').innerText = tareasMateria[0].materia_nombre || "Aula Virtual";
            document.getElementById('titulo-materia-grande').innerText = tareasMateria[0].materia_nombre || "Asignatura";
            document.getElementById('carrera-materia').innerText = tareasMateria[0].carrera_nombre || "Educación";
            document.getElementById('docente-materia').innerHTML = `<i class="fas fa-user-tie"></i> Docente Encargado`;
        }

        renderizarTareasParaEstudiante();

    } catch (error) {
        console.error("Error al recopilar datos de la materia:", error);
        contenedorTareas.innerHTML = `<p class="no-tasks" style="color:#ef4444;">⚠️ No se pudo establecer conexión para sincronizar la malla.</p>`;
    }
}

// 2. Pintar las tarjetas de las tareas visibles en la pantalla
function renderizarTareasParaEstudiante() {
    contenedorTareas.innerHTML = "";

    // Filtramos para que el alumno SOLO vea las que están marcadas como 'visible'
    const tareasVisibles = tareasMateria.filter(t => t.visibilidad !== 'oculto');

    if (tareasVisibles.length === 0) {
        contenedorTareas.innerHTML = `<p class="no-tasks"><i class="fas fa-folder-open"></i> El docente aún no ha publicado instrumentos de evaluación para esta asignatura.</p>`;
        return;
    }

    tareasVisibles.forEach(t => {
        const tarjeta = document.createElement('div');
        tarjeta.className = "tarjeta-tarea-alumno";

        // Verificamos si el alumno ya realizó la entrega previamente (basado en un flag opcional de tu DB)
        const yaEntrego = t.alumno_entrego === true || t.alumno_entrego === 'true';

        let botonAccionHtml = `
            <button class="btn-entregar" onclick="abrirModalEntrega('${t.id}', '${t.titulo}', '${t.formatos || 'PDF,DOCX'}')">
                <i class="fas fa-cloud-upload-alt"></i> Entregar Tarea
            </button>
        `;

        if (yaEntrego) {
            botonAccionHtml = `
                <span class="btn-entregado-exito">
                    <i class="fas fa-check-circle"></i> Tarea Entregada
                </span>
            `;
        }

        tarjeta.innerHTML = `
            <div class="tarea-detalles">
                <h4>${t.titulo}</h4>
                <p>${t.descripcion || 'Sin descripción adicional.'}</p>
                <p><i class="fas fa-calendar-alt" style="color: #007bff;"></i> <strong>Vence:</strong> ${t.fecha} a las ${t.hora} hs.</p>
                <p><i class="fas fa-file-code" style="color: #6c757d;"></i> <strong>Formatos requeridos:</strong> <span class="badge-formato">${t.formatos || 'PDF, DOCX, EXCEL, IMG'}</span></p>
            </div>
            <div class="tarea-accion">
                ${botonAccionHtml}
            </div>
        `;
        contenedorTareas.appendChild(tarjeta);
    });
}

// 3. Control y Apertura del Modal de Carga
window.abrirModalEntrega = (id, titulo, formatos) => {
    document.getElementById('modal-tarea-id').value = id;
    document.getElementById('modal-tarea-titulo').innerText = titulo;
    document.getElementById('modal-tarea-formatos').innerText = formatos;
    
    // Limpiamos formularios anteriores
    document.getElementById('form-subir-entrega').reset();
    vistaPrevia.classList.add('hidden');

    const modal = document.getElementById('modal-entrega');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
};

window.cerrarModal = () => {
    const modal = document.getElementById('modal-entrega');
    modal.classList.add('hidden');
    modal.style.display = 'none';
};

// Escucha para mostrar el nombre del archivo al seleccionarlo
function configurarEscuchaArchivo() {
    archivoInput.addEventListener('change', () => {
        if (archivoInput.files.length > 0) {
            nombreArchivoSel.innerText = archivoInput.files[0].name;
            vistaPrevia.classList.remove('hidden');
        } else {
            vistaPrevia.classList.add('hidden');
        }
    });
}

// 4. Envío del Formulario (Subida de Archivos con FormData)
document.getElementById('form-subir-entrega').addEventListener('submit', async (e) => {
    e.preventDefault();

    const idTarea = document.getElementById('modal-tarea-id').value;
    const comentario = document.getElementById('comentario-entrega').value;
    const archivo = archivoInput.files[0];

    // Usamos FormData porque vamos a enviar un archivo binario real
    const formData = new FormData();
    formData.append('tarea_id', idTarea);
    formData.append('usuario_id', usuarioId);
    formData.append('comentario', comentario);
    formData.append('archivo_guia', archivo); // Nombre de campo compatible con Multer en el backend

    try {
        const respuesta = await fetch(`${API_BASE_URL}/guardar_entrega_alumno`, {
            method: 'POST',
            body: formData 
            // NOTA: Cuando se usa FormData NO se pone 'Content-Type' en el header, el navegador lo calcula solo.
        });

        const resultado = await respuesta.json();

        if (respuesta.ok && resultado.success) {
            alert("¡Tu tarea ha sido alzada con éxito!");
            cerrarModal();
            cargarDatosYAsignaturas(); // Recargamos para que el botón cambie a "Tarea Entregada"
        } else {
            alert(resultado.error || "Ocurrió un error al procesar el archivo en el servidor.");
        }

    } catch (error) {
        console.error("Error en la subida:", error);
        alert("Error de red: No se pudo alzar el archivo al servidor.");
    }
});