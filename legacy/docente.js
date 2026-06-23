(function protegerPanelDocente() {
    const estaLogueado = localStorage.getItem('usuarioLogueado');
    const rolGuardado = localStorage.getItem('rolUsuario');
    const rol = rolGuardado ? rolGuardado.toLowerCase().trim() : '';

    if (!estaLogueado || estaLogueado !== 'true') {
        localStorage.clear();
        window.location.href = 'login.html';
        return;
    }

    if (rol !== 'docente') {
        localStorage.clear();
        alert('⛔ Acceso denegado: No tienes permisos de Docente para ver este panel.');
        window.location.href = 'login.html';
        return;
    }
})();

document.addEventListener('DOMContentLoaded', () => {

    const API_BASE_URL = "http://localhost:3000/api"; 
    const usuarioId = localStorage.getItem('user_id') || localStorage.getItem('id') || localStorage.getItem('usuario_id'); 
    const nombreReal = localStorage.getItem('nombre') || localStorage.getItem('usuario_nombre') || localStorage.getItem('nombreUsuario');

    // Saludo al docente
    const docenteNombreFormat = nombreReal ? `Profesor/a ${nombreReal.trim()}!` : "Profesor/a!";
    const userNameElement = document.getElementById('nombre-docente-span') || document.getElementById('nombre-docente') || document.getElementById('saludo-docente');
    if (userNameElement) {
        userNameElement.textContent = `¡Bienvenido, ${docenteNombreFormat}`;
    }

    // Elementos de la Interfaz Existentes
    const avatarBtn = document.getElementById('avatar-btn');
    const profileDropdown = document.getElementById('profile-dropdown');
    const materiaSelect = document.getElementById('materia-select-docente') || document.querySelector('select');
    
    const btnNuevaTarea = document.getElementById('btn-nueva-tarea');
    const contenedorModal = document.getElementById('modal-tarea');
    const btnCerrarModal = document.getElementById('btn-cerrar-modal');
    const btnCancelarTarea = document.getElementById('btn-cancelar-tarea');
    const formTarea = document.getElementById('form-tarea');
    
    const alertaSinMateria = document.getElementById('sin-materia-alerta'); 
    const contenedorTareasSeccion = document.getElementById('contenedor-tareas-seccion');
    const listaTareasContenedor = document.getElementById('lista-tareas-docente');

    // 🔑 NUEVOS ELEMENTOS: Para la gestión de Claves de Acceso
    const contenedorClaveMateria = document.getElementById('contenedor-clave-materia');
    const textoClaveSeguridad = document.getElementById('texto-clave-seguridad');
    const btnEditarClaveMateria = document.getElementById('btn-editar-clave-materia');
    const modalClaveMateriaDocente = document.getElementById('modal-clave-materia-docente');
    const inputNuevaClaveMateria = document.getElementById('input-nueva-clave-materia');
    const btnCancelarClaveDocente = document.getElementById('btn-cancelar-clave-docente');
    const btnGuardarClaveDocente = document.getElementById('btn-guardar-clave-docente');

    let listadoTareas = [];
    const materiaGuardada = localStorage.getItem('materia_activa_id');

    // ==========================================================================
    // FUNCIÓN: Cargar las materias del Docente de forma unificada
    // ==========================================================================
    async function cargarMateriasDocente(idMateriaPreseleccionada) {
        if (!usuarioId || !materiaSelect) {
            console.error("❌ Falta el ID del usuario o el elemento select en el HTML");
            return;
        }

        try {
            const respuesta = await fetch(`${API_BASE_URL}/obtener_materias_docente?usuario_id=${usuarioId}`);
            if (!respuesta.ok) throw new Error(`HTTP error! status: ${respuesta.status}`);
            
            const materias = await respuesta.json();

            if (materias && materias.length > 0) {
                materiaSelect.innerHTML = '<option value="" disabled selected>Seleccione Asignatura:</option>';
                
                materias.forEach(mat => {
                    const option = document.createElement("option");
                    option.value = mat.id; 
                    
                    // Aseguramos la lectura de los campos que vengan del backend
                    const nombreMateria = mat.nombre || mat.materia_nombre || "Materia sin nombre";
                    const nombreCarrera = mat.carrera_nombre || `Carrera`;
                    const numSemestre = mat.semestre || "1";

                    // Guardamos la clave directamente en el dataset de la opción para un acceso ultra rápido
                    option.dataset.clave = mat.clave_seguridad || 'No asignada';

                    option.textContent = `${nombreMateria} — ${nombreCarrera} (${numSemestre}° Semestre)`;
                    materiaSelect.appendChild(option);
                });

                // Si ya había una materia activa guardada, la autoseleccionamos
                if (idMateriaPreseleccionada && materias.some(m => m.id.toString() === idMateriaPreseleccionada.toString())) {
                    materiaSelect.value = idMateriaPreseleccionada;
                    activarSeccionesVisibles();
                    actualizarBarraClaveSeguridad(); // Mostrar clave de la materia guardada
                    cargarDatosDocente(idMateriaPreseleccionada);
                } else {
                    resetearInterfazDocente();
                }
            } else {
                materiaSelect.innerHTML = '<option value="" disabled selected>No tienes materias asignadas aún</option>';
                resetearInterfazDocente();
            }
        } catch (error) {
            console.error("❌ Error al poblar el desplegable de materias:", error);
            materiaSelect.innerHTML = '<option value="" disabled selected>⚠️ Error al cargar materias</option>';
        }
    }

    // ==========================================================================
    // FUNCIÓN: Actualizar dinámicamente la barra de la Clave de Seguridad
    // ==========================================================================
    function actualizarBarraClaveSeguridad() {
        const opcionSeleccionada = materiaSelect.options[materiaSelect.selectedIndex];
        if (opcionSeleccionada && opcionSeleccionada.value !== "") {
            const claveActual = opcionSeleccionada.dataset.clave || '1234';
            
            if (textoClaveSeguridad) textoClaveSeguridad.textContent = claveActual;
            if (contenedorClaveMateria) contenedorClaveMateria.classList.remove('hidden');
        }
    }

    // ==========================================================================
    // EVENTO: Escuchar cambios de selección en el Combobox de Materias
    // ==========================================================================
    if (materiaSelect) {
        materiaSelect.addEventListener('change', () => {
            const materiaIdActiva = materiaSelect.value;

            if (materiaIdActiva && materiaIdActiva !== "") {
                activarSeccionesVisibles();
                actualizarBarraClaveSeguridad();
                localStorage.setItem('materia_activa_id', materiaIdActiva);
                cargarDatosDocente(materiaIdActiva); 
            } else {
                resetearInterfazDocente();
            }
        });
    }

    function activarSeccionesVisibles() {
        if (btnNuevaTarea) btnNuevaTarea.disabled = false;
        if (alertaSinMateria) {
            alertaSinMateria.classList.add('hidden');
            alertaSinMateria.style.display = 'none';
        }
        if (contenedorTareasSeccion) {
            contenedorTareasSeccion.classList.remove('hidden');
            contenedorTareasSeccion.style.display = 'block';
        }
    }

    function resetearInterfazDocente() {
        if (btnNuevaTarea) btnNuevaTarea.disabled = true;
        if (alertaSinMateria) {
            alertaSinMateria.classList.remove('hidden');
            alertaSinMateria.style.display = 'block';
        }
        if (contenedorTareasSeccion) {
            contenedorTareasSeccion.classList.add('hidden');
            contenedorTareasSeccion.style.display = 'none';
        }
        if (contenedorClaveMateria) {
            contenedorClaveMateria.classList.add('hidden');
        }
        localStorage.removeItem('materia_activa_id');
    }

    // Arranque inicial de la aplicación
    cargarMateriasDocente(materiaGuardada);

    // ==========================================================================
    // SECCIÓN: Ventana Modal para Actualizar la Clave de Seguridad (FETCH)
    // ==========================================================================
    if (btnEditarClaveMateria && modalClaveMateriaDocente) {
        btnEditarClaveMateria.addEventListener('click', () => {
            const opcionSeleccionada = materiaSelect.options[materiaSelect.selectedIndex];
            // Cargamos la clave actual dentro de la caja de texto para comodidad del profesor
            if (opcionSeleccionada) {
                inputNuevaClaveMateria.value = opcionSeleccionada.dataset.clave || '';
            }
            modalClaveMateriaDocente.classList.remove('hidden');
            modalClaveMateriaDocente.style.display = 'flex';
        });
    }

    const cerrarModalClave = () => {
        if (modalClaveMateriaDocente) {
            modalClaveMateriaDocente.classList.add('hidden');
            modalClaveMateriaDocente.style.display = 'none';
        }
    };

    if (btnCancelarClaveDocente) btnCancelarClaveDocente.addEventListener('click', cerrarModalClave);

    if (btnGuardarClaveDocente) {
        btnGuardarClaveDocente.addEventListener('click', async () => {
            const activeMateriaId = materiaSelect.value;
            const nuevaClave = inputNuevaClaveMateria.value.trim();

            if (!nuevaClave) {
                alert("⚠️ Por favor, ingresá una clave válida.");
                return;
            }

            try {
                // Hacemos el envío de actualización directo al backend
                const respuesta = await fetch(`${API_BASE_URL}/actualizar_clave_materia`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        materia_id: parseInt(activeMateriaId, 10),
                        clave_seguridad: nuevaClave
                    })
                });

                if (respuesta.ok) {
                    alert("🎉 Clave de seguridad actualizada correctamente.");
                    
                    // Actualizamos dinámicamente la información en el DOM sin recargar
                    const opcionSeleccionada = materiaSelect.options[materiaSelect.selectedIndex];
                    if (opcionSeleccionada) {
                        opcionSeleccionada.dataset.clave = nuevaClave;
                    }
                    if (textoClaveSeguridad) textoClaveSeguridad.textContent = nuevaClave;
                    
                    cerrarModalClave();
                } else {
                    alert("Hubo un error al intentar guardar la contraseña en el servidor.");
                }
            } catch (error) {
                console.error("❌ Error en la solicitud de cambio de clave:", error);
                alert("No se pudo conectar con el servidor para actualizar la contraseña.");
            }
        });
    }

    // ==========================================================================
    // SECCIÓN: Carga y Renderizado de Tareas del Servidor
    // ==========================================================================
    async function cargarDatosDocente(materiaId) {
        if (!listaTareasContenedor) return;
        
        try {
            listaTareasContenedor.innerHTML = `<p style="color:#111111; text-align:center; padding: 20px;">Buscando instrumentos de evaluación...</p>`;

            const respuesta = await fetch(`${API_BASE_URL}/obtener_panel_docente?materia_id=${materiaId}&usuario_id=${usuarioId}`);
            if (!respuesta.ok) throw new Error(`HTTP error! status: ${respuesta.status}`);

            const datos = await respuesta.json();
            listadoTareas = Array.isArray(datos) ? datos : (datos.tareas || []);
            renderizarTareasDocente();

        } catch (error) {
            console.error("Error al conectar con el backend:", error);
            listaTareasContenedor.innerHTML = `<p style="color:#ef4444; text-align:center; padding: 20px;">⚠️ Error al cargar los datos del servidor.</p>`;
        }
    }

    function renderizarTareasDocente() {
        if (!listaTareasContenedor) return;
        listaTareasContenedor.innerHTML = "";

        if (listadoTareas.length === 0) {
            listaTareasContenedor.innerHTML = `<p class="no-tasks" style="text-align:center; color:#111111; font-style:italic; padding: 40px;">No hay tareas creadas para esta materia.</p>`;
            return;
        }

        listadoTareas.forEach(t => {
            const card = document.createElement('div');
            card.className = `tarjeta-tarea ${t.visibilidad === 'oculto' ? 'tarea-borrador' : ''}`;
            
            if (t.visibilidad === 'oculto') {
                card.style.opacity = "0.65";
                card.style.borderStyle = "dashed";
            }

            const iconVisibilidad = t.visibilidad === 'visible' ? 'fa-eye' : 'fa-eye-slash';
            const claseVisibilidad = t.visibilidad === 'visible' ? 'visible' : 'oculto';
            const formatosLista = Array.isArray(t.formatos) ? t.formatos : (t.formatos ? t.formatos.split(',') : []);

            card.innerHTML = `
                <div class="tarea-header-card" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <h4 style="margin: 0; color: #1e293b; font-size: 1.1rem; font-weight: 600;">${t.titulo}</h4>
                    <button type="button" 
                            class="btn-visibilidad-toggle ${claseVisibilidad}" 
                            data-id="${t.id}"
                            data-estado="${t.visibilidad}"
                            onclick="window.alternarVisibilidad(this)" 
                            style="background: none; border: none; cursor: pointer; color: #64748b; padding: 4px; font-size: 1rem;">
                        <i class="fas ${iconVisibilidad}"></i>
                    </button>
                </div>
                <div style="margin-bottom: 14px;">
                    <p class="tarea-tiempos" style="margin: 4px 0; font-size: 0.9rem; color: #475569; display: flex; align-items: center; gap: 6px;">
                        <i class="fas fa-calendar-alt" style="color: #0084ff;"></i> <strong>Vence:</strong> ${t.fecha} a las ${t.hora} hs.
                    </p>
                    <p class="formatos-badge-lista" style="margin: 6px 0 0 0; font-size: 0.85rem; color: #64748b;">
                        <strong>Formatos:</strong> <span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-weight: 500; color: #334155;">${formatosLista.join(', ') || 'Cualquiera'}</span>
                    </p>
                </div>
                <div>
                    <div class="tarea-estados-row" style="display: flex; gap: 10px;">
                        <div class="estado-box" onclick="window.location.href='corregir_tarea.html?tarea_id=${t.id}&titulo=${encodeURIComponent(t.titulo)}'" style="flex: 1; background: #eff6ff; color: #1e40af; text-align: center; padding: 8px; border-radius: 6px; font-size: 0.85rem; border: 1px solid rgba(30,64,175,0.08); cursor: pointer;">
                            <span style="display: block; font-size: 1.2rem; font-weight: bold; margin-bottom: 2px;">${t.entregados || 0}</span> Entregas
                        </div>
                        <div class="estado-box" style="flex: 1; background: #f0fdf4; color: #166534; text-align: center; padding: 8px; border-radius: 6px; font-size: 0.85rem; border: 1px solid rgba(22,101,52,0.08);">
                            <span style="display: block; font-size: 1.2rem; font-weight: bold; margin-bottom: 2px;">${t.calificados || 0}</span> Calificadas
                        </div>
                    </div>
                </div>
            `;
            listaTareasContenedor.appendChild(card);
        });
    }

    window.alternarVisibilidad = async (boton) => {
        const id = boton.getAttribute('data-id');
        const estadoActual = boton.getAttribute('data-estado');
        const nuevoEstado = estadoActual === 'visible' ? 'oculto' : 'visible';

        try {
            const respuesta = await fetch(`${API_BASE_URL}/actualizar_visibilidad_tarea`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tarea_id: parseInt(id, 10), visibilidad: nuevoEstado })
            });

            if (respuesta.ok) {
                listadoTareas = listadoTareas.map(t => t.id == id ? { ...t, visibilidad: nuevoEstado } : t);
                renderizarTareasDocente();
            } else {
                alert("No se pudo cambiar el estado de visibilidad.");
            }
        } catch (error) {
            console.error("Error en visibilidad:", error);
            alert("Ocurrió un error al intentar comunicar el cambio de visibilidad.");
        }
    };

    // ==========================================================================
    // SECCIÓN: Modals de Creación de Tareas
    // ==========================================================================
    if (btnNuevaTarea && contenedorModal) {
        btnNuevaTarea.addEventListener('click', () => {
            if (formTarea) formTarea.reset();
            contenedorModal.classList.remove('hidden');
            contenedorModal.style.display = 'flex'; 
        });
    }

    const cerrarModalForm = () => {
        if (contenedorModal) {
            contenedorModal.classList.add('hidden');
            contenedorModal.style.display = 'none';
        }
    };

    if (btnCerrarModal) btnCerrarModal.addEventListener('click', cerrarModalForm);
    if (btnCancelarTarea) btnCancelarTarea.addEventListener('click', cerrarModalForm);

    if (formTarea) {
        formTarea.addEventListener('submit', async (e) => {
            e.preventDefault();

            const activeMateriaId = materiaSelect.value;
            const titulo = document.getElementById('tarea-titulo').value.trim();
            const descripcion = document.getElementById('tarea-desc').value.trim();
            const fecha = document.getElementById('tarea-fecha').value;
            const hora = document.getElementById('tarea-hora').value;
            const visibilidadSelect = document.getElementById('tarea-visibilidad');
            const visibilidad = visibilidadSelect ? visibilidadSelect.value : 'visible';
            
            const formatosSeleccionados = Array.from(document.querySelectorAll('input[name="formato"]:checked')).map(el => el.value);

            const payloadTarea = {
                materia_id: activeMateriaId,
                usuario_id: usuarioId, 
                titulo: titulo,
                descripcion: descripcion,
                fecha: fecha,
                hora: hora,
                formatos: formatosSeleccionados.join(','),
                visibilidad: visibilidad
            };

            try {
                const respuesta = await fetch(`${API_BASE_URL}/guardar_nueva_tarea`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payloadTarea)
                });

                if (respuesta.ok) {
                    alert("🎉 Tarea guardada de forma exitosa");
                    cerrarModalForm();
                    cargarDatosDocente(activeMateriaId);
                } else {
                    alert("Hubo un problema al almacenar la tarea.");
                }
            } catch (error) {
                console.error("Error al registrar tarea:", error);
            }
        });
    }

    // Dropdowns Globales (Perfil y Academia)
    if (avatarBtn && profileDropdown) {
        avatarBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            profileDropdown.classList.toggle('show');
        });
    }

    const btnAcademia = document.getElementById('btn-academia');
    const menuAcademia = document.getElementById('menu-academia');

    if (btnAcademia && menuAcademia) {
        btnAcademia.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            menuAcademia.classList.toggle('show-menu');

            const flecha = btnAcademia.querySelector('.icon-flecha') || btnAcademia.querySelector('i.fa-chevron-down');
            if (flecha) {
                flecha.style.transition = 'transform 0.2s ease';
                flecha.style.transform = menuAcademia.classList.contains('show-menu') ? 'rotate(180deg)' : 'rotate(0deg)';
            }
        });
    }

    document.addEventListener('click', () => {
        if (profileDropdown) profileDropdown.classList.remove('show');
        if (menuAcademia) {
            menuAcademia.classList.remove('show-menu');
            const flecha = btnAcademia?.querySelector('.icon-flecha') || btnAcademia?.querySelector('i.fa-chevron-down');
            if (flecha) flecha.style.transform = 'rotate(0deg)';
        }
    });

    const btnCerrarSesion = document.getElementById('btnCerrarSesion');
    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.clear();
            window.location.href = 'login.html';
        });
    }
});