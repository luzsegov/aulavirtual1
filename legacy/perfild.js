document.addEventListener('DOMContentLoaded', () => {
    // 1. Obtener el ID guardado en localStorage
    let rawUsuarioId = localStorage.getItem('usuario_id');

    // Si no hay sesión iniciada, redirigir al login inmediatamente
    if (!rawUsuarioId || rawUsuarioId === 'undefined' || rawUsuarioId === 'null') {
        window.location.href = 'login.html';
        return;
    }

    // 🔥 SOLUCIÓN AL ERROR 404: Extraer estrictamente caracteres numéricos
    const usuarioId = rawUsuarioId.replace(/\D/g, '');

    if (!usuarioId) {
        console.error("El ID de usuario recuperado no contiene un formato numérico válido.");
        window.location.href = 'login.html';
        return;
    }

    // CONFIGURACIÓN DE URL BASE
    const API_BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? "http://localhost:3000/api"
        : "/api";

    // ==========================================
    // MENÚS DROPDOWN DE LA NAVBAR (Perfil y Academia)
    // ==========================================
    const avatarBtn = document.getElementById('avatar-btn');
    const profileDropdown = document.getElementById('profile-dropdown');
    const btnAcademia = document.getElementById('btn-academia');
    const menuAcademia = document.getElementById('menu-academia');

    // Dropdown del Perfil de Usuario
    if (avatarBtn && profileDropdown) {
        avatarBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (menuAcademia) menuAcademia.classList.remove('show'); // Cerrar el otro si se abre este
            profileDropdown.classList.toggle('show');
        });
    }

    // ✨ NUEVO: Dropdown de la sección Academia
    if (btnAcademia && menuAcademia) {
        btnAcademia.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (profileDropdown) profileDropdown.classList.remove('show'); // Cerrar el otro si se abre este
            menuAcademia.classList.toggle('show');
        });
    }

    // Cierre de menús al hacer clic en cualquier parte externa de la pantalla
    document.addEventListener('click', (e) => {
        if (profileDropdown && !profileDropdown.contains(e.target) && e.target !== avatarBtn) {
            profileDropdown.classList.remove('show');
        }
        if (menuAcademia && !menuAcademia.contains(e.target) && e.target !== btnAcademia) {
            menuAcademia.classList.remove('show');
        }
    });

    // ==========================================
    // CONMUTADOR VISUAL DE CONTRASEÑAS (Ojos icon)
    // ==========================================
    const ojosContrasena = document.querySelectorAll('.toggle-password');

    ojosContrasena.forEach(ojo => {
        ojo.addEventListener('click', () => {
            const idInputDestino = ojo.getAttribute('data-target');
            const inputContrasena = document.getElementById(idInputDestino);

            if (inputContrasena) {
                if (inputContrasena.type === "password") {
                    inputContrasena.type = "text";
                    ojo.classList.remove('fa-eye');
                    ojo.classList.add('fa-eye-slash');
                } else {
                    inputContrasena.type = "password";
                    ojo.classList.remove('fa-eye-slash');
                    ojo.classList.add('fa-eye');
                }
            }
        });
    });

    // ==========================================
    // SELECCIÓN Y PREVISUALIZACIÓN DE FOTO
    // ==========================================
    const contenedorAvatar = document.getElementById('contenedor-foto-perfil');
    const inputArchivoFoto = document.getElementById('input-archivo-foto');
    const imgPerfilVista = document.getElementById('perfil-foto-vista');

    if (contenedorAvatar && inputArchivoFoto) {
        contenedorAvatar.addEventListener('click', () => {
            inputArchivoFoto.click();
        });
    }

    if (inputArchivoFoto && imgPerfilVista) {
        inputArchivoFoto.addEventListener('change', () => {
            const archivo = inputArchivoFoto.files[0];
            if (archivo) {
                const lector = new FileReader();
                lector.onload = function(e) {
                    imgPerfilVista.src = e.target.result;
                }
                lector.readAsDataURL(archivo);
            }
        });
    }

    // ==========================================
    // NODOS PRINCIPALES DEL FORMULARIO
    // ==========================================
    const formPerfil = document.getElementById('form-perfil-docente');
    const txtNombreDocente = document.getElementById('txt-nombre-docente');
    const infoCedula = document.getElementById('info-cedula');
    const listaMaterias = document.getElementById('lista-materias-perfil');
    const inputCorreo = document.getElementById('input-correo');
    const inputTelefono = document.getElementById('input-telefono');
    const inputPassActual = document.getElementById('input-password-actual');
    const inputPassNueva = document.getElementById('input-password-nueva');
    const msgEstado = document.getElementById('msg-estado-perfil');

    // Carga inicial al cargar el DOM
    cargarDatosPerfilDocente();

    // ==========================================
    // CARGA DE DATOS DESDE EL SERVIDOR (GET)
    // ==========================================
    function cargarDatosPerfilDocente() {
        fetch(`${API_BASE_URL}/perfil_docente/${usuarioId}`)
            .then(res => {
                if (!res.ok) throw new Error(`Error de red: Estado ${res.status}`);
                return res.json();
            })
            .then(async (docente) => {
                if (docente.success) {
                    if (txtNombreDocente) txtNombreDocente.textContent = docente.nombre || 'Docente Institucional';
                    if (infoCedula) infoCedula.value = docente.cedula || '';
                    if (inputCorreo) inputCorreo.value = docente.email || docente.correo || '';
                    if (inputTelefono) inputTelefono.value = docente.telefono || '';
                    
                    if (docente.foto_url && imgPerfilVista) {
                        imgPerfilVista.src = docente.foto_url;
                        if (avatarBtn) avatarBtn.src = docente.foto_url;
                    }

                    // Renderizado de asignaturas vinculadas
                    if (listaMaterias) {
                        listaMaterias.innerHTML = '';
                        
                        if (docente.materias && docente.materias.length > 0) {
                            docente.materias.forEach(materia => {
                                const li = document.createElement('li');
                                li.className = 'materia-item';
                                li.innerHTML = `
                                    <i class="fas fa-bookmark de-bullet"></i> 
                                    <strong>${materia.materia_nombre}</strong> 
                                    <span class="materia-meta">(${materia.carrera_nombre || 'General'} — ${materia.semestre}° Semestre)</span>
                                `;
                                listaMaterias.appendChild(li);
                            });
                        } else {
                            // Petición alternativa de respaldo en caso de que no vengan incrustadas
                            try {
                                const resMateriasAux = await fetch(`${API_BASE_URL}/obtener_catedras?docente_id=${usuarioId}`);
                                if (!resMateriasAux.ok) throw new Error();
                                const listaMateriasAux = await resMateriasAux.json();

                                if (listaMateriasAux && listaMateriasAux.length > 0) {
                                    listaMateriasAux.forEach(materia => {
                                        const li = document.createElement('li');
                                        li.className = 'materia-item';
                                        li.innerHTML = `
                                            <i class="fas fa-bookmark de-bullet"></i> 
                                            <strong>${materia.materia_nombre}</strong> 
                                            <span class="materia-meta">(${materia.carrera_nombre || 'General'} — ${materia.semestre}° Semestre)</span>
                                        `;
                                        listaMaterias.appendChild(li);
                                    });
                                } else {
                                    listaMaterias.innerHTML = `<li class="vacio-item"><i class="fas fa-info-circle"></i> No tienes materias asignadas actualmente.</li>`;
                                }
                            } catch (errMaterias) {
                                console.error("Error al deducir las cátedras del docente:", errMaterias);
                                listaMaterias.innerHTML = `<li class="vacio-item"><i class="fas fa-info-circle"></i> No tienes materias asignadas actualmente.</li>`;
                            }
                        }
                    }

                } else {
                    console.error("Error del servidor:", docente.mensaje);
                    if (txtNombreDocente) txtNombreDocente.textContent = "Error al cargar datos";
                    if (listaMaterias) listaMaterias.innerHTML = `<li class="error-item"><i class="fas fa-exclamation-triangle"></i> Error al recuperar asignaturas.</li>`;
                }
            })
            .catch(err => {
                console.error("Error de conexión al cargar perfil:", err);
                if (txtNombreDocente) txtNombreDocente.textContent = "Error de red / Servidor Caído";
                if (listaMaterias) listaMaterias.innerHTML = `<li class="error-item"><i class="fas fa-exclamation-triangle"></i> Error al recuperar asignaturas.</li>`;
            });
    }

    // ==========================================
    // ENVÍO Y ACTUALIZACIÓN DE DATOS (POST)
    // ==========================================
    if (formPerfil) {
        formPerfil.addEventListener('submit', (e) => {
            e.preventDefault();
            
            if (msgEstado) {
                msgEstado.className = "mensaje-alerta hidden";
            }

            const formData = new FormData();
            formData.append('usuario_id', usuarioId);
            formData.append('email', inputCorreo.value);
            formData.append('telefono', inputTelefono.value);
            formData.append('passActual', inputPassActual.value);
            formData.append('passNueva', inputPassNueva.value);
            
            if (inputArchivoFoto && inputArchivoFoto.files[0]) {
                formData.append('foto_perfil', inputArchivoFoto.files[0]);
            }

            fetch(`${API_BASE_URL}/perfil_docente/actualizar`, {
                method: 'POST',
                body: formData
            })
            .then(res => {
                if (!res.ok) throw new Error(`Error HTTP: Status ${res.status}`);
                return res.json();
            })
            .then(respuesta => {
                if (respuesta.success) {
                    if (msgEstado) {
                        msgEstado.textContent = "🎉 ¡Tus datos se actualizaron con éxito!";
                        msgEstado.className = "mensaje-alerta exito";
                        msgEstado.classList.remove('hidden');
                    }
                    if (inputPassActual) inputPassActual.value = "";
                    if (inputPassNueva) inputPassNueva.value = "";
                    
                    cargarDatosPerfilDocente();
                } else {
                    if (msgEstado) {
                        msgEstado.textContent = respuesta.mensaje || "Error al procesar la actualización.";
                        msgEstado.className = "mensaje-alerta error";
                        msgEstado.classList.remove('hidden');
                    }
                }
            })
            .catch(err => {
                console.error("Error al conectar con el servidor:", err);
                if (msgEstado) {
                    msgEstado.textContent = "Error al conectar con la base de datos.";
                    msgEstado.className = "mensaje-alerta error";
                    msgEstado.classList.remove('hidden');
                }
            });
        });
    }

    // ==========================================
    // CONTROLADOR DE CIERRE DE SESIÓN (SALIR)
    // ==========================================
    const btnSalir = document.getElementById('btn-salir');
    if (btnSalir) {
        btnSalir.addEventListener('click', () => {
            localStorage.clear(); // Limpia las credenciales almacenadas para evitar vulnerabilidades
        });
    }
});