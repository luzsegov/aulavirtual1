document.addEventListener("DOMContentLoaded", () => {
    
    // 1. VERIFICACIÓN DE SESIÓN
    const USUARIO_LOGUEADO_ID = localStorage.getItem("usuario_id"); 
    const USUARIO_LOGUEADO_NOMBRE = localStorage.getItem("usuario_nombre");

    if (!USUARIO_LOGUEADO_ID || !USUARIO_LOGUEADO_NOMBRE) {
        window.location.href = "login.html";
        return;
    }

    const API_BASE_URL = "http://localhost:3000/api";

    // ==========================================================================
    // 2. ELEMENTOS DEL DOM
    // ==========================================================================
    const nombreAlumnoSpan = document.getElementById("nombre-alumno"); 
    const carreraSelect = document.getElementById("carrera-select"); 
    const wrapperClave = document.getElementById("wrapper-clave-matricula");
    const inputClave = document.getElementById("clave-carrera-input");
    const btnMatricularse = document.getElementById("btn-verificar-clave");
    const btnRevelarClave = document.getElementById("btn-revelar-clave");
    
    // Contenedor principal de la caja de matrícula
    const seccionMatriculacionCaja = document.getElementById("seccion-matriculacion-caja");
    
    const sinMateriasBox = document.getElementById("sin-materias");
    const tarjetasContainer = document.getElementById("tarjetas-container");

    // Elementos del Menú de Perfil (Navbar)
    const avatarBtn = document.getElementById("avatar-btn");
    const profileDropdown = document.getElementById("profile-dropdown");
    const btnCerrarSesion = document.getElementById("btnCerrarSesion");

    // Asignar nombre del alumno en la bienvenida
    if (nombreAlumnoSpan) {
        nombreAlumnoSpan.textContent = USUARIO_LOGUEADO_NOMBRE;
    }

    // Ejecutar cargas iniciales de control
    verificarYSolicitarMaterias();
    cargarDesplegableCarreras();

    // ==========================================================================
    // 3. INTERACTIVIDAD DEL MENÚ DE PERFIL (NAVBAR)
    // ==========================================================================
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

    // 4. LÓGICA DE SELECCIÓN DE PROGRAMA ACADÉMICO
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

    // ==========================================================================
    // 5. ACCIÓN DEL BOTÓN: MATRICULARSE (MODIFICADO PARA ENDPOINT UNIFICADO)
    // ==========================================================================
    if (btnMatricularse) {
        btnMatricularse.addEventListener("click", async () => {
            const carreraSeleccionadaId = carreraSelect ? carreraSelect.value : null;
            const claveTexto = inputClave ? inputClave.value.trim() : "";

            // Validación de seguridad estricta en el cliente
            if (!USUARIO_LOGUEADO_ID || USUARIO_LOGUEADO_ID === "null") {
                alert("Error de sesión: ID de usuario no encontrado. Por favor, vuelva a iniciar sesión.");
                window.location.href = "login.html";
                return;
            }

            if (!carreraSeleccionadaId || carreraSeleccionadaId === "null" || carreraSeleccionadaId === "") {
                alert("Por favor, selecciona una carrera del despliegue.");
                return;
            }

            if (!claveTexto) {
                alert("Por favor, introduce la clave de acceso.");
                return;
            }

            try {
                // 👇 MODIFICACIÓN CLAVE: Cambiamos la URL para apuntar a la API híbrida unificada
                const response = await fetch(`${API_BASE_URL}/admin/registrar_matricula`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        usuario_id: parseInt(USUARIO_LOGUEADO_ID, 10),
                        carrera_id: parseInt(carreraSeleccionadaId, 10),
                        llave_acceso: claveTexto // Mantiene el nombre que tu backend unificado espera cruzar con clave_seguridad
                    })
                });

                const data = await response.json();

                if (response.ok && data.success) {
                    alert(data.message || "¡Te has matriculado de forma exitosa!");
                    
                    if (inputClave) inputClave.value = "";
                    if (wrapperClave) {
                        wrapperClave.classList.remove("clave-matricula-visible");
                        wrapperClave.classList.add("clave-matricula-hidden");
                    }
                    
                    // Revalidar el estado del alumno inmediatamente para pintar las materias
                    verificarYSolicitarMaterias();
                } else {
                    alert(data.error || "Clave de acceso inválida para esta carrera.");
                }

            } catch (error) {
                console.error("Error en el proceso de inscripción:", error);
                alert("No se pudo establecer conexión con el servidor.");
            }
        });
    }

    // ==========================================================================
    // 6. CONSUMO DE APIS: CARGAR CARRERAS EN EL SELECT
    // ==========================================================================
    async function cargarDesplegableCarreras() {
        try {
            const response = await fetch(`${API_BASE_URL}/carreras`);
            const carreras = await response.json(); 
            if (Array.isArray(carreras) && carreraSelect) {
                carreraSelect.innerHTML = '<option value="" disabled selected>Seleccione una carrera...</option>'; 
                
                carreras.forEach(carrera => {
                    const option = document.createElement("option");
                    option.value = carrera.id;       
                    option.textContent = carrera.nombre; 
                    carreraSelect.appendChild(option);
                });
            }
        } catch (error) {
            console.error("Error al poblar el desplegable de carreras:", error);
        }
    }

    // ==========================================================================
    // 7. VALIDACIÓN PERMANENTE Y RENDER DE MATERIAS
    // ==========================================================================
    async function verificarYSolicitarMaterias() {
        try {
            const response = await fetch(`${API_BASE_URL}/obtener_matricula_alumno?usuario_id=${USUARIO_LOGUEADO_ID}`);
            
            if (!response.ok) {
                throw new Error("Error al consultar el estado de la matrícula");
            }
            
            const estadoMatricula = await response.json();

            // CASO 1: EL ALUMNO YA ESTÁ MATRICULADO
            if (estadoMatricula.matriculado === true) {
                
                if (seccionMatriculacionCaja) {
                    seccionMatriculacionCaja.style.display = "none";
                }

                if (sinMateriasBox) sinMateriasBox.style.display = "none";
                
                if (tarjetasContainer) {
                    tarjetasContainer.style.display = "grid";
                    tarjetasContainer.innerHTML = ""; 

                    // Renderizar las materias con la estructura visual premium e interactiva
                    estadoMatricula.materias.forEach(materia => {
                        const boxMateria = document.createElement("div");
                        boxMateria.className = "course-card"; 
                        
                        // Al hacer clic pide la clave de la materia en vez de pasar directo (Estilo Classroom)
                        boxMateria.addEventListener("click", () => {
                            solicitarClaveMateria(materia.id);
                        });

                        boxMateria.innerHTML = `
                            <div class="course-header-banner">
                                <div class="course-icon">
                                    <i class="fas fa-book-reader"></i>
                                </div>
                            </div>
                            <div class="course-info">
                                <h3>${materia.nombre}</h3>
                                <span class="course-badge-semestre">${materia.semestre}° Semestre</span>
                                <p class="course-docente">
                                    <i class="fas fa-user-tie"></i> <span>Prof: ${materia.docente_nombre || "Por asignar"}</span>
                                </p>
                                <button class="btn-acceder" style="width:100%; margin-top:10px; background:#003366; color:white; border:none; padding:8px; border-radius:4px; cursor:pointer; font-weight:600;">
                                    <i class="fas fa-sign-in-alt"></i> Acceder a la Clase
                                </button>
                            </div>
                        `;
                        tarjetasContainer.appendChild(boxMateria);
                    });
                }
            } 
            // CASO 2: EL ALUMNO AÚN NO SE HA MATRICULADO
            else {
                if (seccionMatriculacionCaja) {
                    seccionMatriculacionCaja.style.display = "flex"; 
                }
                if (sinMateriasBox) {
                    sinMateriasBox.style.display = "block"; 
                }
                if (tarjetasContainer) {
                    tarjetasContainer.style.display = "none";
                    tarjetasContainer.innerHTML = "";
                }
            }
        } catch (error) {
            console.error("Error al verificar y renderizar el panel del alumno:", error);
            
            if (seccionMatriculacionCaja) seccionMatriculacionCaja.style.display = "flex"; 
            if (sinMateriasBox) sinMateriasBox.style.display = "block"; 
            if (tarjetasContainer) tarjetasContainer.style.display = "none";
        }
    }

    // ==========================================================================
    // 8. FUNCIONES ADICIONALES: CONTROL DEL MODAL DE CLAVES DE MATERIAS
    // ==========================================================================
    function solicitarClaveMateria(materiaId) {
        let modal = document.getElementById('modal-clave-materia');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'modal-clave-materia';
            modal.style = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); display: none; justify-content: center; align-items: center; z-index: 2000; padding: 20px;";
            modal.innerHTML = `
                <div style="background: white; padding: 25px; border-radius: 8px; width: 100%; max-width: 400px; box-shadow: 0 10px 25px rgba(0,0,0,0.2); text-align: center;">
                    <i class="fas fa-lock" style="font-size: 2.5rem; color: #003366; margin-bottom: 15px;"></i>
                    <h3 style="margin: 0 0 10px 0; color: #003366;">Clave de Asignatura</h3>
                    <p style="color: #64748b; font-size: 0.9rem; margin-bottom: 20px;">Ingresa la clave de seguridad provista por el docente para entrar al aula.</p>
                    <input type="hidden" id="modal-materia-id">
                    <input type="password" id="input-clave-materia" placeholder="Introduce la clave de la materia" style="width: 100%; padding: 12px; border: 1px solid #cbd5e1; border-radius: 6px; text-align: center; font-size: 1.1rem; margin-bottom: 20px;">
                    <div style="display: flex; gap: 10px; justify-content: center;">
                        <button type="button" id="btn-cancelar-modal" style="background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: 600;">Cancelar</button>
                        <button type="button" id="btn-confirmar-modal" style="background: #003366; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: 600;">Entrar a Clase</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById('btn-cancelar-modal').addEventListener('click', cerrarModalClave);
            document.getElementById('btn-confirmar-modal').addEventListener('click', procesarAccesoClave);
        }

        document.getElementById('modal-materia-id').value = materiaId;
        document.getElementById('input-clave-materia').value = '';
        modal.style.display = 'flex';
    }

    function cerrarModalClave() {
        const modal = document.getElementById('modal-clave-materia');
        if (modal) modal.style.display = 'none';
    }

    async function procesarAccesoClave() {
        const materiaId = document.getElementById('modal-materia-id').value;
        const claveIngresada = document.getElementById('input-clave-materia').value;

        if (!claveIngresada.trim()) {
            alert('⚠️ Por favor, introduce la clave de acceso.');
            return;
        }

        try {
            const respuesta = await fetch(`${API_BASE_URL}/alumno/verificar_clave_materia`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ materia_id: materiaId, clave_ingresada: claveIngresada })
            });

            const resultado = await respuesta.json();

            if (respuesta.ok && resultado.success) {
                alert('🔓 ¡Acceso concedido!');
                cerrarModalClave();
                window.location.href = `materia.html?id=${materiaId}`;
            } else {
                alert(`❌ ${resultado.error || 'Clave incorrecta.'}`);
            }
        } catch (error) {
            console.error('Error al validar acceso a la materia:', error);
            alert('Error de conexión con el servidor.');
        }
    }
});