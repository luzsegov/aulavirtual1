document.addEventListener('DOMContentLoaded', () => {

    // CORRECCIÓN CRÍTICA: Se cambia "user_id" por "usuario_id" que es el que usas en el login
    const usuarioId = localStorage.getItem('usuario_id');

    // Si no hay sesión iniciada, redirigir al login inmediatamente
    if (!usuarioId || usuarioId === 'undefined' || usuarioId === 'null') {
        window.location.href = 'login.html';
        return;
    }

    // Configuración de la URL Base de tu Servidor Express
    const API_BASE_URL = "http://localhost:3000/api";

    // ==========================================
    // MENÚS DROPDOWN DE LA NAVBAR (Adaptado a tus clases)
    // ==========================================
    const avatarBtn = document.getElementById('avatar-btn');
    const profileDropdown = document.getElementById('profile-dropdown');

    if (avatarBtn && profileDropdown) {
        avatarBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            profileDropdown.classList.toggle('show');
        });
    }

    document.addEventListener('click', (e) => {
        if (profileDropdown && !profileDropdown.contains(e.target) && e.target !== avatarBtn) {
            profileDropdown.classList.remove('show');
        }
    });

    // ==========================================
    // CONMUTADOR VISUAL DE CONTRASEÑAS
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
    // SELECCIÓN Y PREVISUALIZACIÓN DE FOTO ALUMNO
    // ==========================================
    const contenedorAvatar = document.querySelector('.avatar-zona');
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
    // CONFIGURACIÓN DE NODOS DEL PERFIL ALUMNO
    // ==========================================
    const formPerfil = document.getElementById('form-perfil-alumno');
    const txtNombre = document.getElementById('txt-nombre-alumno');
    const infoCarrera = document.getElementById('info-carrera');
    const infoCedula = document.getElementById('info-cedula');
    const infoCurso = document.getElementById('info-curso');
    const inputCorreo = document.getElementById('input-correo');
    const inputTelefono = document.getElementById('input-telefono');
    const inputPassActual = document.getElementById('input-password-actual');
    const inputPassNueva = document.getElementById('input-password-nueva');
    const msgEstado = document.getElementById('msg-estado-perfil');

    // Ejecutar carga inicial de datos al entrar a la página
    cargarDatosPerfilAlumno();

    // ==========================================
    // CARGA Y SOLICITUD DE DATOS DESDE EL SERVIDOR (GET)
    // ==========================================
    function cargarDatosPerfilAlumno() {
        // Apunta al endpoint correcto pasando el ID verificado de la sesión
        fetch(`${API_BASE_URL}/perfil_alumno/${usuarioId}`)
            .then(res => {
                if (!res.ok) throw new Error("Error en respuesta de red");
                return res.json();
            })
            .then(async (alumno) => {
                if (alumno.success) {
                    // Mapeo e inserción de datos directo a los inputs de tu HTML
                    if (txtNombre) txtNombre.textContent = alumno.nombre || 'Estudiante Regular';
                    if (infoCarrera) infoCarrera.value = alumno.carrera || 'No asignada';
                    if (infoCedula) infoCedula.value = alumno.cedula || '';
                    if (inputCorreo) inputCorreo.value = alumno.email || '';
                    if (inputTelefono) inputTelefono.value = alumno.telefono || '';
                    
                    // Si el estudiante posee foto en el servidor, la actualiza
                    if (alumno.foto_url && imgPerfilVista) {
                        imgPerfilVista.src = alumno.foto_url;
                    }

                    // CORRECCIÓN PARA CURSO / SEMESTRE NO ASIGNADO
                    if (infoCurso) {
                        if (alumno.curso && alumno.curso !== 'No asignado') {
                            infoCurso.value = alumno.curso;
                        } else {
                            // Si en la tabla de usuarios es null, consultamos dinámicamente sus asignaturas
                            try {
                                const resMaterias = await fetch(`${API_BASE_URL}/obtener_calificaciones?alumno_id=${usuarioId}`);
                                const listaMaterias = await resMaterias.json();

                                if (listaMaterias && listaMaterias.length > 0) {
                                    // Tomamos el semestre de la primera materia activa como referencia
                                    const semestreDeducido = listaMaterias[0].semestre;
                                    infoCurso.value = `${semestreDeducido}° Semestre`;
                                } else {
                                    infoCurso.value = "Sin materias inscritas";
                                }
                            } catch (errMaterias) {
                                console.error("Error al deducir el semestre del alumno:", errMaterias);
                                infoCurso.value = "Pendiente de Asignación";
                            }
                        }
                    }

                } else {
                    console.error("Error del servidor:", alumno.mensaje);
                    if (txtNombre) txtNombre.textContent = "Error al mapear datos";
                }
            })
            .catch(err => {
                console.error("Error de conexión al cargar perfil:", err);
                if (txtNombre) txtNombre.textContent = "Error de red / Servidor Caído";
            });
    }

    // ==========================================
    // ACTUALIZACIÓN DE DATOS (POST)
    // ==========================================
    if (formPerfil) {
        formPerfil.addEventListener('submit', (e) => {
            e.preventDefault();
            
            if (msgEstado) {
                msgEstado.className = "mensaje-alerta hidden";
            }

            // Crear FormData para empaquetar textos y archivos juntos
            const formData = new FormData();
            formData.append('usuario_id', usuarioId);
            formData.append('email', inputCorreo.value);
            formData.append('telefono', inputTelefono.value);
            formData.append('passActual', inputPassActual.value);
            formData.append('passNueva', inputPassNueva.value);
            
            if (inputArchivoFoto && inputArchivoFoto.files[0]) {
                formData.append('foto_perfil', inputArchivoFoto.files[0]);
            }

            fetch(`${API_BASE_URL}/perfil_alumno/actualizar`, {
                method: 'POST',
                body: formData
            })
            .then(res => res.json())
            .then(respuesta => {
                if (respuesta.success) {
                    if (msgEstado) {
                        msgEstado.textContent = "¡Tus datos se actualizaron con éxito!";
                        msgEstado.className = "mensaje-alerta exito";
                    }
                    // Limpieza preventiva de campos de contraseñas
                    if (inputPassActual) inputPassActual.value = "";
                    if (inputPassNueva) inputPassNueva.value = "";
                    
                    // Recargar campos actualizados desde la base de datos
                    cargarDatosPerfilAlumno();
                } else {
                    if (msgEstado) {
                        msgEstado.textContent = respuesta.mensaje || "Error al procesar la actualización.";
                        msgEstado.className = "mensaje-alerta error";
                    }
                }
            })
            .catch(err => {
                console.error("Error al conectar con el servidor:", err);
                if (msgEstado) {
                    msgEstado.textContent = "Error al conectar con la base de datos.";
                    msgEstado.className = "mensaje-alerta error";
                }
            });
        });
    }
});