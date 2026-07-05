document.addEventListener("DOMContentLoaded", () => {
    
    // 1. VERIFICACIÓN DE SESIÓN EN EL CLIENTE
    const USUARIO_LOGUEADO_ID = localStorage.getItem("usuario_id"); 
    const USUARIO_LOGUEADO_NOMBRE = localStorage.getItem("usuario_nombre");

    if (!USUARIO_LOGUEADO_ID || !USUARIO_LOGUEADO_NOMBRE) {
        window.location.href = "login.html";
        return;
    }

    const API_BASE_URL = "http://localhost:3000/api";

    /* 2. ELEMENTOS DEL DOM */
    const nombreAlumnoSpan = document.getElementById("nombre-alumno"); 
    const carreraSelect = document.getElementById("carrera-select"); 
    const wrapperClave = document.getElementById("wrapper-clave-matricula");
    const inputClave = document.getElementById("clave-carrera-input");
    const btnMatricularse = document.getElementById("btn-verificar-clave");
    const btnRevelarClave = document.getElementById("btn-revelar-clave");
    
    const seccionMatriculacionCaja = document.getElementById("seccion-matriculacion-caja");
    const sinMateriasBox = document.getElementById("sin-materias");
    const tarjetasContainer = document.getElementById("tarjetas-container");

    // Elementos del Menú de Perfil (Navbar)
    const avatarBtn = document.getElementById("avatar-btn");
    const profileDropdown = document.getElementById("profile-dropdown");
    const btnCerrarSesion = document.getElementById("btnCerrarSesion");

    // Asignar nombre del alumno en el banner de bienvenida
    if (nombreAlumnoSpan) {
        nombreAlumnoSpan.textContent = USUARIO_LOGUEADO_NOMBRE;
    }

    // Ejecutar cargas iniciales al ingresar a la plataforma
    cargarAsignaturasDisponibles();
    cargarDesplegableCarreras();

    /* 3. INTERACTIVIDAD DEL MENÚ DE PERFIL (NAVBAR) */
    if (avatarBtn && profileDropdown) {
        avatarBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation(); 
            profileDropdown.classList.toggle("show");
        });
    }

    document.addEventListener("click", (e) => {
        if (profileDropdown && !profileDropdown.contains(e.target) && e.target !== avatarBtn) {
            profileDropdown.classList.remove("show");
        }
    });

    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            localStorage.clear();
            window.location.href = "login.html";
        });
    }

    // 4. LÓGICA VISUAL DEL SELECT DE CARRERAS (Opcional si mantenés el buscador superior)
    if (carreraSelect) {
        carreraSelect.addEventListener("change", () => {
            if (carreraSelect.value !== "") {
                if (wrapperClave) {
                    wrapperClave.classList.remove("clave-matricula-hidden");
                    wrapperClave.classList.add("clave-matricula-visible");
                }
                if (inputClave) {
                    inputClave.value = "";
                    inputClave.focus();
                }
            } else {
                if (wrapperClave) {
                    wrapperClave.classList.remove("clave-matricula-visible");
                    wrapperClave.classList.add("clave-matricula-hidden");
                }
            }
        });
    }

    if (btnRevelarClave && inputClave) {
        btnRevelarClave.addEventListener("click", () => {
            if (inputClave.type === "password") {
                inputClave.type = "text";
                btnRevelarClave.classList.remove("fa-eye");
                btnRevelarClave.classList.add("fa-eye-slash");
            } else {
                inputClave.type = "password";
                btnRevelarClave.classList.remove("fa-eye-slash");
                btnRevelarClave.classList.add("fa-eye");
            }
        });
    }

    // 5. CONSUMO DE APIS: POBLAR EL DESPLEGABLE DE CARRERAS
    async function cargarDesplegableCarreras() {
        try {
            const response = await fetch(`${API_BASE_URL}/carreras`);
            const carreras = await response.json(); 
            if (Array.isArray(carreras) && carreraSelect) {
                carreraSelect.innerHTML = '<option value="" disabled selected>Filtrar asignaturas por carrera...</option>';
                carreras.forEach(carrera => {
                    const option = document.createElement("option");
                    option.value = carrera.id;       
                    option.textContent = carrera.nombre.toUpperCase(); 
                    carreraSelect.appendChild(option);
                });
            }
        } catch (error) {
            console.error("Error al poblar el desplegable de carreras:", error);
        }
    }
    // ==========================================================================
    // 6. RENDERIZADO DE MATERIAS OPTIMIZADO (SEGÚN TU NUEVO ENDPOINT)
    // ==========================================================================
    async function cargarAsignaturasDisponibles() {
        try {
            if (seccionMatriculacionCaja) seccionMatriculacionCaja.style.display = "none";

            const response = await fetch(`${API_BASE_URL}/alumno/mis_materias/${USUARIO_LOGUEADO_ID}`);
            if (!response.ok) throw new Error("Error al consultar materias");
            
            const estadoAcademico = await response.json();
            
            if (estadoAcademico.status === 'sin_matricula' || !estadoAcademico.materias || estadoAcademico.materias.length === 0) {
                if (sinMateriasBox) {
                    sinMateriasBox.style.display = "block";
                }
                if (tarjetasContainer) tarjetasContainer.style.display = "none";
                return;
            }

            if (sinMateriasBox) sinMateriasBox.style.display = "none";
            if (tarjetasContainer) {
                tarjetasContainer.style.display = "grid";
                tarjetasContainer.innerHTML = ""; 

                estadoAcademico.materias.forEach(materia => {
                    const boxMateria = document.createElement("div");
                    boxMateria.className = "course-card"; 
                    
                    boxMateria.addEventListener("click", () => {
                        if (materia.ya_inscrito) {
                            // Si ya se unió antes, directo al aula sin escalas
                            window.location.href = `materia.html?id=${materia.id}`;
                        } else {
                            // Si es nuevo, solicita el código de acceso
                            solicitarClaveMateria(materia.id, materia.nombre);
                        }
                    });

                    // Cambiamos el estilo visual del botón según el estado del alumno
                    const textoBoton = materia.ya_inscrito ? 'Ingresar al Aula' : 'Unirse a la Clase';
                    const iconoBoton = materia.ya_inscrito ? 'fa-door-open' : 'fa-key';
                    const colorBanner = materia.ya_inscrito ? '#1e3a8a' : '#475569'; // Azul si ya entró, Gris si está cerrado

                    boxMateria.innerHTML = `
                        <div class="course-header-banner" style="background: ${colorBanner}; 
                        padding: 20px; border-top-left-radius: 8px; border-top-right-radius: 
                        8px; position: relative;">
                            <div class="course-icon" style="background: white; width: 50px; 
                            height: 50px; border-radius: 50%; display: flex; justify-content: 
                            center; align-items: center; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                                <i class="fas fa-graduation-cap" style="color: ${colorBanner}; 
                                font-size: 1.4rem;"></i>
                            </div>
                        </div>
                        <div class="course-info" style="padding: 15px;">
                            <h3 style="margin: 0 0 8px 0; font-size: 1.1rem; 
                            color: #1e293b;">${materia.nombre}</h3>
                            <span class="course-badge-semestre" 
                            style="background: #e0f2fe; color: #0369a1; padding: 2px 
                            6px; border-radius: 4px; font-size: 0.75rem; font-weight: bold;">
                                ${materia.semestre}° Semestre
                            </span>
                            <p class="course-docente" style="margin: 10px 0 0 0; font-size: 
                            0.85rem; color: #64748b;">
                                <i class="fas fa-user-tie"></i> 
                                <span>Prof: ${materia.docente_nombre || "Por asignar"}</span>
                            </p>
                            <button class="btn-acceder" style="width:100%; margin-top:15px; 
                            background: ${colorBanner}; color:white; border:none; padding:10px; 
                            border-radius:6px; cursor:pointer; font-weight:600; display: flex; 
                            justify-content: center; align-items: center; gap: 8px;">
                                <i class="fas ${iconoBoton}"></i> ${textoBoton}
                            </button>
                        </div>
                    `;
                    tarjetasContainer.appendChild(boxMateria);
                });
            }
        } catch (error) {
            console.error("❌ Error al renderizar el panel online del alumno:", error);
        }
    }

    // ==========================================================================
    // 7. CONTROL DEL MODAL DE ACCESO POR CLAVE DE MATERIA (CLASSROOM MODE)
    // ==========================================================================
    function solicitarClaveMateria(materiaId, materiaNombre) {
        let modal = document.getElementById('modal-clave-materia');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'modal-clave-materia';
            modal.style = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: none; justify-content: center; align-items: center; z-index: 2000; padding: 20px;";
            modal.innerHTML = `
                <div style="background: white; padding: 25px; border-radius: 8px; width: 100%; max-width: 400px; box-shadow: 0 10px 25px rgba(0,0,0,0.2); text-align: center;">
                    <i class="fas fa-lock" style="font-size: 2.5rem; color: #003366; margin-bottom: 15px;"></i>
                    <h3 style="margin: 0 0 5px 0; color: #003366;" id="modal-titulo-materia">Clave de Asignatura</h3>
                    <p style="color: #64748b; font-size: 0.9rem; margin-bottom: 20px;">Ingresá la clave de acceso provista por el docente para unirte a esta aula virtual.</p>
                    
                    <input type="hidden" id="modal-materia-id">
                    <input type="password" id="input-clave-materia" placeholder="Código de la clase" style="width: 100%; padding: 12px; border: 1px solid #cbd5e1; border-radius: 6px; text-align: center; font-size: 1.1rem; margin-bottom: 20px; text-transform: uppercase;">
    
                    <div style="display: flex; gap: 10px; justify-content: center;">
                        <button type="button" id="btn-cancelar-modal" style="background: white; color: #64748b; border: 1px solid #cbd5e1; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: 600;">Cancelar</button>
                        <button type="button" id="btn-confirmar-modal" style="background: #003366; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: 600;">Unirse a la Clase</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById('btn-cancelar-modal').addEventListener('click', cerrarModalClave);
            document.getElementById('btn-confirmar-modal').addEventListener('click', procesarAccesoClave);
        }

        // Seteamos variables contextuales de la tarjeta clickeada
        document.getElementById('modal-titulo-materia').textContent = materiaNombre;
        document.getElementById('modal-materia-id').value = materiaId;
        document.getElementById('input-clave-materia').value = '';
        modal.style.display = 'flex';
        document.getElementById('input-clave-materia').focus();
    }

    function cerrarModalClave() {
        const modal = document.getElementById('modal-clave-materia');
        if (modal) modal.style.display = 'none';
    }

    async function procesarAccesoClave() {
        const materiaId = document.getElementById('modal-materia-id').value;
        const claveIngresada = document.getElementById('input-clave-materia').value.trim();

        if (!claveIngresada) {
            alert('⚠️ Por favor, introduce la clave proporcionada por tu docente.');
            return;
        }

        try {
            const respuesta = await fetch(`${API_BASE_URL}/alumno/acceso_materia`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    usuario_id: parseInt(USUARIO_LOGUEADO_ID, 10), 
                    materia_id: parseInt(materiaId, 10), 
                    clave_seguridad: claveIngresada 
                })
            });

            const resultado = await respuesta.json();

            if (respuesta.ok && resultado.success) {
                alert(resultado.message || '🔓 ¡Te has unido al aula virtual con éxito!');
                cerrarModalClave();
                
                cargarAsignaturasDisponibles(); 
                
            } else {
                alert(`❌ ${resultado.error || 'La clave ingresada no coincide.'}`);
            }
        } catch (error) {
            console.error('Error al validar acceso a la materia:', error);
            alert('Error de red al intentar conectar con el campus virtual.');
        }
    }
});