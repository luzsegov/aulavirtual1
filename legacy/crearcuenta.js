document.addEventListener('DOMContentLoaded', () => {
    
    const btnEstudiante = document.getElementById('sel-estudiante');
    const btnDocente = document.getElementById('sel-docente');
    const inputCarrera = document.getElementById('input-carrera');
    const sectionEstudiante = document.getElementById('sec-estudiante');
    const sectionDocente = document.getElementById('sec-docente');
    const submitBtn = document.getElementById('submit-text');
    const formulario = document.getElementById('registro-form');
    const passField = document.getElementById('pass-field');

    // NUEVOS ELEMENTOS DEL PANEL MULTI-SELECCIÓN
    const contenedorCarrerasChecks = document.getElementById('contenedor-carreras-checks');
    const listadoMateriasPorCarrera = document.getElementById('listado-materias-por-carrera');

    let esDocente = false;
    let cacheTodasLasMaterias = []; // Guardará las materias para filtrarlas dinámicamente en el cliente

    // Estado inicial obligatorio para Estudiantes por defecto
    if (inputCarrera) inputCarrera.required = true;

    // Alternar campos visibles en la interfaz de usuario según el Rol
    if (btnEstudiante && btnDocente) {
        btnEstudiante.addEventListener('click', () => {
            esDocente = false;
            btnEstudiante.classList.add('active');
            btnDocente.classList.remove('active');
            
            if (inputCarrera) inputCarrera.required = true;
            
            sectionEstudiante.classList.remove('hidden');
            sectionDocente.classList.add('hidden');
            if (submitBtn) submitBtn.textContent = "Crear mi cuenta";
        });

        btnDocente.addEventListener('click', () => {
            esDocente = true;
            btnDocente.classList.add('active');
            btnEstudiante.classList.remove('active');
            
            if (inputCarrera) inputCarrera.required = false;
            
            sectionEstudiante.classList.add('hidden');
            sectionDocente.classList.remove('hidden');
            if (submitBtn) submitBtn.textContent = "Crear cuenta";
        });
    }

    // Mostrar u ocultar caracteres de la contraseña (Icono Ojo)
    const togglePass = document.getElementById('toggle-pass');
    if (togglePass && passField) {
        togglePass.addEventListener('click', () => {
            const isPass = passField.type === 'password';
            passField.type = isPass ? 'text' : 'password';
            togglePass.classList.toggle('fa-eye');
            togglePass.classList.toggle('fa-eye-slash');
        });
    }

    // --- CARGAR DATOS DESDE EL BACKEND AL INICIAR ---
    async function cargarDatosIniciales() {
        // 1. Cargar catálogo de Carreras para Estudiantes (Select) y para Docentes (Checkboxes)
        try {
            const res = await fetch('http://localhost:3000/api/carreras');
            if (res.ok) {
                const carreras = await res.json();
                
                // Rellenar select de estudiante
                if (inputCarrera) {
                    let opciones = '<option value="" disabled selected>Selecciona tu carrera</option>';
                    carreras.forEach(c => {
                        opciones += `<option value="${c.id}">${c.nombre}</option>`;
                    });
                    inputCarrera.innerHTML = opciones;
                }

                // Rellenar cuadritos de carreras para el docente
                if (contenedorCarrerasChecks) {
                    contenedorCarrerasChecks.innerHTML = '';
                    carreras.forEach(c => {
                        const div = document.createElement('div');
                        div.innerHTML = `
                            <label class="item-check-carrera">
                                <input type="checkbox" class="check-carrera" value="${c.id}" data-nombre="${c.nombre}">
                                <span>${c.nombre}</span>
                            </label>
                        `;
                        contenedorCarrerasChecks.appendChild(div);
                    });

                    // Evento para reaccionar al marcar/desmarcar carreras
                    document.querySelectorAll('.check-carrera').forEach(chk => {
                        chk.addEventListener('change', renderizarColumnasMaterias);
                    });
                }
            }
        } catch (err) { 
            console.error('Error al cargar carreras:', err); 
        }

        // 2. Traer el catálogo de materias completo y guardarlo en memoria caché
        try {
            const res = await fetch('http://localhost:3000/api/materias'); 
            if (res.ok) {
                cacheTodasLasMaterias = await res.json();
            } else {
                console.error('Error en la respuesta del servidor al traer materias:', res.status);
            }
        } catch (err) { 
            console.error('Error al precargar materias en el frontend:', err); 
        }
    }

    // --- FUNCIÓN DINÁMICA: Renderiza u oculta las materias según las carreras marcadas ---
    function renderizarColumnasMaterias() {
        if (!listadoMateriasPorCarrera) return;

        // Capturamos cuáles cuadritos de carrera están activos
        const carrerasSeleccionadas = Array.from(document.querySelectorAll('.check-carrera:checked'));
        
        // Si no hay ninguna carrera marcada, mostramos el mensaje de ayuda inicial
        if (carrerasSeleccionadas.length === 0) {
            listadoMateriasPorCarrera.innerHTML = `
                <div style="font-size: 0.88em; color: #003366; text-align: center; 
                padding: 15px; border: 1px dashed #ccc; border-radius: 6px; background: #fafafa;">
                    Selecciona una o más carreras arriba para desplegar su malla curricular.
                </div>
            `;
            return;
        }

        listadoMateriasPorCarrera.innerHTML = ''; // Limpiamos el contenedor

        // Por cada carrera marcada, construimos un bloque modular con sus asignaturas
        carrerasSeleccionadas.forEach(carreraCheck => {
            const idCarrera = carreraCheck.value;
            const nombreCarrera = carreraCheck.getAttribute('data-nombre');

            // Filtramos las materias que pertenecen de forma estricta a este id de carrera
            // Buscamos coincidencia tanto por id (m.carrera_id) como por nombre si hiciera falta
            const materiasDeEstaCarrera = cacheTodasLasMaterias.filter(m => 
                String(m.carrera_id) === String(idCarrera) || m.carrera_nombre === nombreCarrera
            );

            const bloque = document.createElement('div');
            bloque.className = 'bloque-carrera-materias';
            
            let htmlMaterias = '';
            if (materiasDeEstaCarrera.length === 0) {
                htmlMaterias = `<p style="font-size: 0.85em; color: #999; font-style: italic; padding-left: 5px;">No hay materias cargadas para esta carrera.</p>`;
            } else {
                htmlMaterias = materiasDeEstaCarrera.map(m => `
                    <label class="item-check-materia" style="color: #003366; font-weight: 500;">
                        <input type="checkbox" class="check-materia-final" value="${m.id}">
                        <span>${m.nombre} <span style="color: #003366; font-weight: bold;">(${m.semestre}º Semestre)</span></span>
                    </label>
                `).join('');
            }

            bloque.innerHTML = `
                <h4 class="titulo-bloque-carrera">
                    <i class="fas fa-graduation-cap"></i> ${nombreCarrera}
                </h4>
                <div class="subgrid-materias">
                    ${htmlMaterias}
                </div>
            `;
            
            listadoMateriasPorCarrera.appendChild(bloque);
        });
    }

    cargarDatosIniciales();

    // --- PROCESAMIENTO Y ENVÍO DEL FORMULARIO ---
    if (formulario) {
        formulario.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nombre = document.querySelector('input[name="nombre"]')?.value.trim() || '';
            const cedula = document.querySelector('input[name="cedula"]')?.value.trim() || '';
            const email = document.querySelector('input[name="email"]')?.value.trim() || '';
            const password = passField ? passField.value : '';
            const rol = esDocente ? 'docente' : 'estudiante';

            // Almacén de selecciones según el rol
            const carrera_id = !esDocente ? inputCarrera.value : null;
            
            // 👈 NUEVO: Rescatamos todos los IDs de las asignaturas que se marcaron con check
            const materias_ids = esDocente 
                ? Array.from(document.querySelectorAll('.check-materia-final:checked')).map(cb => parseInt(cb.value))
                : [];

            // Validaciones obligatorias de seguridad antes de disparar el fetch
            if (!nombre || !cedula || !email || !password) {
                alert('Por favor completa todos los campos de información personal.');
                return;
            }

            if (!esDocente && !carrera_id) {
                alert('Por favor selecciona tu carrera.');
                return;
            }

            if (esDocente && materias_ids.length === 0) {
                alert('Por favor selecciona al menos una materia asignada para tu perfil docente.');
                return;
            }

            // Construimos el objeto JSON definitivo para enviar al servidor Express
            const datosUsuario = {
                nombre,
                cedula,
                email,
                password,
                rol,
                carrera_id: carrera_id ? parseInt(carrera_id) : null,
                materias_ids: esDocente ? materias_ids : null // Mandamos el arreglo completo de IDs
            };

            try {
                const respuesta = await fetch('http://localhost:3000/api/registrar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(datosUsuario)
                });

                const resultado = await respuesta.json();

                if (respuesta.ok && resultado.success) {
                    alert('¡Cuenta creada con éxito! Se han vinculado tus asignaturas de manera automática.');
                    formulario.reset(); 
                    
                    // Restablece el contenedor de materias dinámicas
                    if (listadoMateriasPorCarrera) renderizarColumnasMaterias();
                    
                    // Restablece la interfaz visual al estado por defecto (Estudiante)
                    if (btnEstudiante) btnEstudiante.click();
                    
                    window.location.href = 'login.html'; 
                } else {
                    alert('Error: ' + (resultado.mensaje || 'No se pudo registrar la cuenta.'));
                }
            } catch (error) {
                console.error('Error de conexión:', error);
                alert('No se pudo establecer comunicación con el servidor.');
            }
        });
    }
});