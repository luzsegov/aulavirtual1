const API_BASE_URL = "http://localhost:3000/api";

// Capturamos los parámetros de la URL (?id=X)
const valoresUrl = window.location.search;
const parametrosUrl = new URLSearchParams(valoresUrl);
const materiaId = parametrosUrl.get('id');

// Recuperamos el usuario logueado real desde el localStorage
const usuarioId = localStorage.getItem('usuario_id'); 

// Elementos de la interfaz (Sincronizados al 100% con tu HTML)
const contenedorTareas = document.getElementById('contenedor-tareas-alumno');
const archivoInput = document.getElementById('archivo-entrega'); // 👈 Sincronizado
const vistaPrevia = document.getElementById('vista-previa-archivo');
const nombreArchivoSel = document.getElementById('nombre-archivo-seleccionado');
const zonaArrastre = document.getElementById('zona-arrastre'); // 👈 Capturado para Drag & Drop

let tareasMateria = [];

// Al iniciar la pantalla
document.addEventListener('DOMContentLoaded', () => {
    if (!materiaId) {
        contenedorTareas.innerHTML = `<p class="no-tasks">⚠️ Error: No se especificó ninguna asignatura de origen.</p>`;
        return;
    }
    if (!usuarioId) {
        window.location.href = "login.html";
        return;
    }
    cargarDatosYAsignaturas();
    configurarEscuchaArchivo();
    configurarDragAndDrop(); // Activamos interactividad de arrastre
});

// 1. Obtener la información de la asignatura y sus guías de trabajo
async function cargarDatosYAsignaturas() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/obtener_panel_docente?materia_id=${materiaId}&usuario_id=${usuarioId}`);
        if (!respuesta.ok) throw new Error("Error en respuesta HTTP");

        const datos = await respuesta.json();
        tareasMateria = Array.isArray(datos) ? datos : (datos.tareas || []);
        
        // Renderizamos los encabezados informativos si hay datos en las etiquetas del HTML
        if (tareasMateria.length > 0) {
            if(document.getElementById('nombre-materia-header')) {
                document.getElementById('nombre-materia-header').innerText = tareasMateria[0].materia_nombre || "Aula Virtual";
            }
            if(document.getElementById('titulo-materia-grande')) {
                document.getElementById('titulo-materia-grande').innerText = tareasMateria[0].materia_nombre || "Asignatura";
            }
            if(document.getElementById('carrera-materia')) {
                document.getElementById('carrera-materia').innerText = tareasMateria[0].carrera_nombre || "Educación Social";
            }
            if(document.getElementById('docente-materia')) {
                document.getElementById('docente-materia').innerHTML = `<i class="fas fa-user-tie"></i> Docente: ${tareasMateria[0].docente_nombre || "Por asignar"}`;
            }
        }

        renderizarTareasParaEstudiante();

    } catch (error) {
        console.error("Error al recopilar datos de la materia:", error);
        contenedorTareas.innerHTML = `<p class="no-tasks" style="color:#ef4444;">⚠️ No se pudo establecer conexión para sincronizar la malla.</p>`;
    }
}

// 2. Pintar las tarjetas de las tareas verificando su estado en tiempo real (Estilo Classroom)
async function renderizarTareasParaEstudiante() {
    contenedorTareas.innerHTML = "";

    // Filtramos para que el alumno SOLO vea las visibles
    const tareasVisibles = tareasMateria.filter(t => t.visibilidad !== 'oculto');

    if (tareasVisibles.length === 0) {
        contenedorTareas.innerHTML = `<p class="no-tasks"><i class="fas fa-folder-open"></i> El docente aún no ha publicado instrumentos de evaluación para esta asignatura.</p>`;
        return;
    }

    for (const t of tareasVisibles) {
        const tarjeta = document.createElement('div');
        tarjeta.className = "tarjeta-tarea-alumno";

        let seccionAccionHtml = "";

        try {
            // Sincronizamos con el endpoint para ver si esta tarea ya fue entregada
            const responseEntrega = await fetch(`${API_BASE_URL}/alumno/estado_entrega?usuario_id=${usuarioId}&tarea_id=${t.id}`);
            const estado = await responseEntrega.json();

            if (estado && estado.entregado) {
                // 🟢 ESTADO: YA ENTREGADO (Muestra archivo, opción de ver y eliminar directamente abajo)
                seccionAccionHtml = `
                    <div class="alert-success" style="padding: 12px; background: #dcfce7; border: 1px solid #bbf7d0; border-radius: 8px; width: 100%; text-align: left;">
                        <p style="color: #166534; margin: 0 0 8px 0; font-size: 0.9rem;"><strong>✅ Entregado:</strong> ${estado.datos.nombre_archivo}</p>
                        <div style="display: flex; gap: 8px;">
                            <a href="http://localhost:3000${estado.datos.ruta_archivo}" target="_blank" class="btn-ver" style="background: #0284c7; color: white; padding: 6px 12px; border-radius: 4px; font-size: 0.8rem; text-decoration: none; font-weight: bold; display: inline-flex; align-items: center; gap: 4px;">
                                <i class="fas fa-eye"></i> Ver Archivo
                            </a>
                            <button onclick="eliminarEntrega(${estado.datos.id})" class="btn-eliminar" style="background: #dc2626; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; font-weight: bold;">
                                <i class="fas fa-trash-alt"></i> Anular Entrega
                            </button>
                        </div>
                    </div>
                `;
            } else {
                // 🔴 ESTADO: PENDIENTE DE ENVÍO
                seccionAccionHtml = `
                    <button class="btn-entregar" onclick="abrirModalEntrega('${t.id}', '${t.titulo}', '${t.formatos || 'PDF,DOCX'}')">
                        <i class="fas fa-cloud-upload-alt"></i> Entregar Tarea
                    </button>
                `;
            }
        } catch (err) {
            console.error("Error al mapear estado de entrega:", err);
            seccionAccionHtml = `<span style="color:red;">Error de sincronización</span>`;
        }

        tarjeta.innerHTML = `
            <div class="tarea-detalles">
                <h4>${t.titulo}</h4>
                <p>${t.descripcion || 'Sin descripción adicional.'}</p>
                <p><i class="fas fa-calendar-alt" style="color: #007bff;"></i> <strong>Vence:</strong> ${t.fecha} a las ${t.hora} hs.</p>
                <p><i class="fas fa-file-code" style="color: #6c757d;"></i> <strong>Formatos requeridos:</strong> <span class="badge-formato">${t.formatos || 'PDF, DOCX'}</span></p>
            </div>
            <div class="tarea-accion" style="display: flex; align-items: center; justify-content: flex-end; min-width: 240px;">
                ${seccionAccionHtml}
            </div>
        `;
        contenedorTareas.appendChild(tarjeta);
    }
}

// 3. Control y Apertura del Modal de Carga
window.abrirModalEntrega = (id, titulo, formatos) => {
    document.getElementById('modal-tarea-id').value = id;
    document.getElementById('modal-tarea-titulo').innerText = titulo;
    document.getElementById('modal-tarea-formatos').innerText = formatos;
    
    // Limpiamos formularios anteriores
    document.getElementById('form-subir-entrega').reset();
    nombreArchivoSel.innerText = "";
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

// Escucha visual clásica para cuando eligen archivo por clic buscador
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

// ✨ AGREGADO: Interactividad real para Arrastrar y Soltar archivos (Drag & Drop)
function configurarDragAndDrop() {
    if(!zonaArrastre) return;

    ['dragenter', 'dragover'].forEach(eventName => {
        zonaArrastre.addEventListener(eventName, (e) => {
            e.preventDefault();
            zonaArrastre.style.background = "#e2e8f0"; // Cambia color de fondo al pasar encima
            zonaArrastre.style.borderColor = "#003366";
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        zonaArrastre.addEventListener(eventName, (e) => {
            e.preventDefault();
            zonaArrastre.style.background = "white"; // Restaura fondo
            zonaArrastre.style.borderColor = "#cbd5e1";
        }, false);
    });

    zonaArrastre.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;

        if(files.length > 0) {
            archivoInput.files = files; // Inyectamos el archivo soltado dentro del input oculto
            nombreArchivoSel.innerText = files[0].name;
            vistaPrevia.classList.remove('hidden');
        }
    }, false);
}

// 4. Envío del Formulario (Sube Archivo + Comentario al Backend unificado)
document.getElementById('form-subir-entrega').addEventListener('submit', async (e) => {
    e.preventDefault();

    const idTarea = document.getElementById('modal-tarea-id').value;
    const comentario = document.getElementById('comentario-entrega').value.trim(); // 👈 Captura el comentario
    const archivo = archivoInput.files[0];

    if (!archivo) {
        alert("⚠️ Por favor, selecciona o arrastra un documento válido antes de confirmar.");
        return;
    }

    const formData = new FormData();
    formData.append('tarea_id', parseInt(idTarea, 10));
    formData.append('usuario_id', parseInt(usuarioId, 10));
    formData.append('archivo_tarea', archivo); // Coincide con uploadTarea.single('archivo_tarea')
    formData.append('comentario', comentario); // Se envía al server por si querés registrarlo

    try {
        const respuesta = await fetch(`${API_BASE_URL}/alumno/subir_entrega`, {
            method: 'POST',
            body: formData 
        });

        const resultado = await respuesta.json();

        if (respuesta.ok && resultado.success) {
            alert(resultado.message || "¡Tu tarea ha sido alzada con éxito!");
            cerrarModal();
            cargarDatosYAsignaturas(); // Recarga las tarjetas al instante
        } else {
            alert(`❌ ${resultado.error || "Ocurrió un error al procesar el archivo en el servidor."}`);
        }

    } catch (error) {
        console.error("Error en la subida:", error);
        alert("Error de red: No se pudo alzar el archivo al servidor.");
    }
});

// 5. Función Global para Anular Envíos Erróneos (Eliminación fluida)
window.eliminarEntrega = async function(id) {
    if (confirm('⚠️ ¿Estás seguro de que deseas anular esta entrega? Tu archivo se eliminará del servidor para que puedas corregirlo.')) {
        try {
            const respuesta = await fetch(`${API_BASE_URL}/alumno/eliminar_entrega/${id}`, { 
                method: 'DELETE' 
            });

            const resultado = await respuesta.json();

            if (respuesta.ok && resultado.success) {
                alert(resultado.message || "Entrega anulada con éxito.");
                cargarDatosYAsignaturas(); // Refrescamos las tarjetas inmediatamente
            } else {
                alert("❌ No se pudo anular la entrega en el servidor.");
            }
        } catch (error) {
            console.error("Error al eliminar entrega:", error);
            alert("Error de comunicación con el servidor.");
        }
    }
}