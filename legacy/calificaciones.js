document.addEventListener('DOMContentLoaded', () => {
    // URL base de tu servidor Node.js
    const API_URL = 'http://localhost:3000/api';
    
    // 🛡️ CORRECCIÓN: Limpieza profunda del ID de sesión para evitar filtraciones de "undefined" o "null" de tipo string
    const estaLogueado = localStorage.getItem('usuarioLogueado') === 'true';
    const rol = (localStorage.getItem('rolUsuario') || '').toLowerCase().trim();
    const storageId = localStorage.getItem('usuario_id') || localStorage.getItem('user_id');

    if (!estaLogueado || rol !== 'docente' || !storageId || storageId === 'undefined' || storageId === 'null') {
        localStorage.clear();
        window.location.href = 'login.html';
        return;
    }
    const usuarioId = storageId; 

    // Elementos del DOM mapeados exactamente de tu HTML
    const selectCarrera = document.getElementById('select-carrera');
    const selectCursoAnio = document.getElementById('select-curso-anio');
    const selectPeriodo = document.getElementById('select-periodo');
    const btnBuscar = document.getElementById('btn-buscar');
    const formBuscar = document.getElementById('form-buscar-cursos');
    const selectMateria = document.getElementById('select-materia');
    const selectTipoExamen = document.getElementById('select-tipo-examen');
    const formGuardarActa = document.getElementById('form-guardar-acta');
    const tablaBody = document.getElementById('tabla-alumnos-notas-body');

    // Secciones interactivas para ocultar/mostrar
    const seccionPlanillaNotas = document.getElementById('seccion-planilla-notas');

    // Función auxiliar para calcular la nota automáticamente basándose en el 60%
    const calcularNotaParaguay = (obtenido, total) => {
        if (!total || obtenido > total || obtenido < 0) return 1;
        const porcentaje = (obtenido / total) * 100;
        
        if (porcentaje < 60) return 1;
        if (porcentaje >= 60 && porcentaje < 70) return 2;
        if (porcentaje >= 70 && porcentaje < 80) return 3;
        if (porcentaje >= 80 && porcentaje < 90) return 4;
        return 5;
    };

    // Comprobar filtros para habilitar botón Buscar de forma dinámica
    const comprobarFiltrosSeleccionados = () => {
        if (selectCarrera && selectCursoAnio && selectMateria) {
            if (selectCarrera.value && selectCursoAnio.value && selectMateria.value) {
                if (btnBuscar) btnBuscar.disabled = false;
            } else {
                if (btnBuscar) btnBuscar.disabled = true;
            }
        }
    };

    // 1. CARGA INICIAL: Traer las carreras del docente logueado
    cargarCarreras();

    function cargarCarreras() {
        if (!selectCarrera) return;
        
        fetch(`${API_URL}/obtener_carreras_docente?usuario_id=${usuarioId}`)
            .then(res => {
                if (!res.ok) throw new Error("El servidor respondió con código de error: " + res.status);
                return res.json();
            })
            .then(carreras => {
                let opcionesHTML = '<option value="">-- Seleccione la Carrera --</option>';
                carreras.forEach(carrera => {
                    opcionesHTML += `<option value="${carrera.id}">${carrera.nombre}</option>`;
                });
                selectCarrera.innerHTML = opcionesHTML;
            })
            .catch(err => {
                console.error("❌ Error crítico cargando carreras de la BD:", err);
                
                selectCarrera.innerHTML = `
                    <option value="">-- Seleccione la Carrera --</option>
                    <option value="1">Profesorado en Ciencias Sociales</option>
                    <option value="2">Profesorado en Ciencias Básicas</option>
                    <option value="3">Profesorado en Lengua y Literatura</option>
                    <option value="4">Profesorado en Matemática</option>
                    <option value="5">Profesorado en Geografía</option>
                    <option value="6">Profesorado en Educación Física</option>
                `;
            });
    }

    // 2. EVENTO CASCADA: Al cambiar carrera, buscar materias asociadas 

    if (selectCarrera) {
        selectCarrera.addEventListener('change', () => {
            const carreraId = selectCarrera.value;
            
            if (!carreraId) {
                if (selectCursoAnio) {
                    selectCursoAnio.innerHTML = '<option value="">-- Seleccione un Año académico --</option>';
                    selectCursoAnio.disabled = true;
                }
                if (selectMateria) {
                    selectMateria.innerHTML = '<option value="">-- Seleccione la Materia --</option>';
                    selectMateria.disabled = true;
                }
                if (btnBuscar) btnBuscar.disabled = true;
                return;
            }

            if (selectCursoAnio) {
                selectCursoAnio.innerHTML = `
                    <option value="">-- Seleccione un Año académico --</option>
                    <option value="1">Primer Año</option>
                    <option value="2">Segundo Año</option>
                    <option value="3">Tercer Año</option>
                    <option value="4">Cuarto Año</option>
                `;
                selectCursoAnio.disabled = false;
            }

            fetch(`${API_URL}/obtener_materias_por_carrera?usuario_id=${usuarioId}&carrera_id=${carreraId}`)
                .then(res => {
                    if (!res.ok) throw new Error("Error al obtener asignaturas");
                    return res.json();
                })
                .then(materias => {
                    if (!selectMateria) return;
                    
                    let materiasHTML = '<option value="">-- Seleccione la Materia --</option>';
                    materias.forEach(materia => {
                        materiasHTML += `<option value="${materia.id}">${materia.nombre} (${materia.semestre}° Semestre)</option>`;
                    });
                    
                    selectMateria.innerHTML = materiasHTML;
                    selectMateria.disabled = false;
                    comprobarFiltrosSeleccionados(); 
                })
                .catch(err => {
                    console.error("❌ Error cargando materias asociadas:", err);
                    if (selectMateria) {
                        selectMateria.disabled = false;
                        if (carreraId === "4") {
                            selectMateria.innerHTML = `
                                <option value="">-- Seleccione la Materia --</option>
                                <option value="4">Álgebra Lineal (1° Semestre)</option>
                                <option value="5">Cálculo I (1° Semestre)</option>
                                <option value="6">Geometría Analítica (2° Semestre)</option>
                            `;
                        } else if (carreraId === "1") {
                            selectMateria.innerHTML = `
                                <option value="">-- Seleccione la Materia --</option>
                                <option value="1">Historia Americana I (1° Semestre)</option>
                                <option value="2">Geografía Humana (1° Semestre)</option>
                                <option value="3">Sociología de la Educaci... (2° Semestre)</option>
                            `;
                        }
                    }
                });
        });
    }

    if (selectCursoAnio) selectCursoAnio.addEventListener('change', comprobarFiltrosSeleccionados);
    if (selectMateria) selectMateria.addEventListener('change', comprobarFiltrosSeleccionados);

    // 3. ACCIÓN BUSCAR: Mostrar planilla e inyectar alumnos desde el nuevo endpoint
    if (formBuscar) {
        formBuscar.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const materiaId = selectMateria.value;
            const materiaNombre = selectMateria.options[selectMateria.selectedIndex].text;
            const periodo = selectPeriodo ? selectPeriodo.value : '2026';

            if (!materiaId) return;

            const txtNombreCursoActivo = document.getElementById('txt-nombre-curso-activo');
            if (txtNombreCursoActivo) {
                txtNombreCursoActivo.textContent = `Cargar Notas de la Materia: ${materiaNombre}`;
            }

            localStorage.setItem('materia_activa_id', materiaId);
            localStorage.setItem('periodo_activo_anio', periodo);

            if (seccionPlanillaNotas) {
                seccionPlanillaNotas.classList.remove('hidden');
                seccionPlanillaNotas.scrollIntoView({ behavior: 'smooth' });
            }

            cargarListaAlumnosPlanilla(materiaId);
        });
    }

    function guardarCalificaciones() {
    const filas = document.querySelectorAll('#tablaAlumnos Cuerpo tr'); // Ajustá al ID real de tu tabla
    const calificaciones = [];

    filas.forEach(fila => {
        const inputPuntos = fila.querySelector('.input-puntos');
        const inputTotal = fila.querySelector('.input-total'); // 🌟 Tu input editable
        
        const inputNota = fila.querySelector('.input-nota');

        if (inputNota) {
            const matriculaId = inputNota.getAttribute('data-matricula');
            
            calificaciones.push({
                matricula_id: matriculaId,
                materia_id: obtenerMateriaIdActual(), // Tu función para rescatar la materia activa
                tipo_examen: document.getElementById('selectTipoExamen').value,
                puntos_obtenidos: parseFloat(inputPuntos.value) || 0,
                total_puntos: parseInt(inputTotal.value, 10) || 40, // 🌟 Envíá el valor editado de la celda
                // asistencia: selectAsistencia ? selectAsistencia.value : 'Presente',
                nota: parseFloat(inputNota.value) || 1
            });
        }
    });

    // Enviamos el array completo al servidor con un fetch POST
    fetch('/api/admin/guardar_calificaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ calificaciones })
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            alert('¡Calificaciones guardadas con éxito!');
        } else {
            alert('Error al guardar: ' + data.error);
        }
    })
    .catch(err => console.error('Error:', err));
}

    // 4. TRAER ESTUDIANTES Y RENDERIZAR VALORES DE TOTALES DINÁMICOS
    function cargarListaAlumnosPlanilla(materiaId) {
        if (!tablaBody) return;
        tablaBody.innerHTML = '<tr><td colspan="8" style="text-align:center;"><i class="fas fa-spinner fa-spin"></i> Sincronizando alumnos matriculados...</td></tr>';

        fetch(`${API_URL}/admin/calificaciones_materia?materia_id=${materiaId}`)
            .then(res => {
                if (!res.ok) throw new Error("Error al traer el listado");
                return res.json();
            })
            .then(alumnos => {
                tablaBody.innerHTML = '';

                if (alumnos.length === 0) {
                    tablaBody.innerHTML = '<tr><td colspan="8" style="text-align:center;">No hay alumnos inscritos en esta asignatura.</td></tr>';
                    return;
                }

                // Determinamos una base sugerida según el tipo de examen seleccionado en el filtro
                const tipoExamenActual = selectTipoExamen ? selectTipoExamen.value : 'EXAMEN PARCIAL';
                let totalSugeridoPorDefecto = 40; // Parciales suelen ser sobre 40
                if (tipoExamenActual === 'EXAMEN FINAL') totalSugeridoPorDefecto = 60; // Finales sobre 60
                if (tipoExamenActual === 'TRABAJO DE INVESTIGACION') totalSugeridoPorDefecto = 20;

                alumnos.forEach((alumno, index) => {
                    const fila = document.createElement('tr');
                    
                    const estadoReal = (alumno.estado_alumno || 'ACTIVO').toUpperCase().trim();
                    const esInactivo = estadoReal === 'INACTIVO';
                    const campoBloqueado = esInactivo ? 'disabled' : '';
                    const estiloFila = esInactivo ? 'background-color: #f8fafc; color: #94a3b8;' : '';

                    const puntosActual = alumno.puntos_obtenidos !== null ? alumno.puntos_obtenidos : '';
                    
                    // 🌟 DINÁMICO: Si la base de datos ya tiene un puntaje total asignado, lo usa. Si no, usa el sugerido del examen.
                    const totalActual = (alumno.puntos_total && alumno.puntos_total !== 100) ? alumno.puntos_total : totalSugeridoPorDefecto;
                    
                    const notaActual = alumno.nota !== null ? alumno.nota : '';
                    

                    const badgeEstado = esInactivo 
                        ? `<span style="background:#fee2e2; color:#ef4444; padding:4px 8px; border-radius:4px; font-size:0.75rem; font-weight:bold;"><i class="fas fa-lock"></i> INACTIVO</span>`
                        : `<span style="background:#dcfce7; color:#166534; padding:4px 8px; border-radius:4px; font-size:0.75rem; font-weight:bold;"><i class="fas fa-check-circle"></i> ACTIVO</span>`;

                    fila.innerHTML = `
    <td style="${estiloFila} text-align: center;">${index + 1}</td>
    <td style="${estiloFila}">${alumno.cedula || 'N/A'}</td>
    <td style="${estiloFila}"><strong>${alumno.estudiante_nombre || alumno.alumno_nombre}</strong></td>
    <td>
        <!-- PUNTOS OBTENIDOS: Editable -->
        <input type="number" min="0" value="${puntosActual}" placeholder="Ej: 38" class="input-puntos" style="width:75px; text-align:center;" ${campoBloqueado}>
    </td>
    <td>
        <!-- 🌟 PUNTAJE TOTAL: ¡COMPLETAMENTE EDITABLE! (Sin el atributo disabled) -->
        <input type="number" min="1" value="${totalActual}" class="input-total" style="width:75px; text-align:center;" ${campoBloqueado}>
    </td>
    
    <td>
        <input type="number" min="1" max="5" value="${notaActual}" 
               class="input-nota" data-matricula="${alumno.matricula_id}" 
               placeholder="1-5" required ${campoBloqueado} style="width:65px; text-align:center;">
    </td>
    <td style="text-align: center; vertical-align: middle;">
        ${badgeEstado}
    </td>
`;
                    const inputPuntosDom = fila.querySelector('.input-puntos');
                    const inputTotalDom = fila.querySelector('.input-total');
                    const inputNotaDom = fila.querySelector('.input-nota');

                    if (inputPuntosDom && inputTotalDom && inputNotaDom) {
                        const actualizarNotaFila = () => {
                        const ptsObt = parseFloat(inputPuntosDom.value);
                        const ptsTot = parseFloat(inputTotalDom.value); // Lee el total modificado por el docente
                        
                    if (!isNaN(ptsObt) && !isNaN(ptsTot) && ptsTot > 0) {
                        // El cálculo de la nota se adapta instantáneamente al nuevo total digitado
                        inputNotaDom.value = calcularNotaParaguay(ptsObt, ptsTot);
                    }
                };

                    inputPuntosDom.addEventListener('input', actualizarNotaFila);
                    inputTotalDom.addEventListener('input', actualizarNotaFila); 
                }

                    tablaBody.appendChild(fila);
                });
            })
            .catch(err => {
                console.error("Error al renderizar los alumnos:", err);
                tablaBody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:red;">⚠️ Error al cargar la planilla de alumnos.</td></tr>';
            });
    }

    // 5. GUARDAR MASIVAMENTE EN LA BASE DE DATOS RECOGIENDO EL TOTAL DINÁMICO CORRESPONDIENTE
    if (formGuardarActa) {
        formGuardarActa.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const materiaId = selectMateria.value;
            const tipoExamen = selectTipoExamen ? selectTipoExamen.value : 'EXAMEN PARCIAL';
            const filas = tablaBody.querySelectorAll('tr');
            const listaCalificaciones = [];

            if (filas.length === 0 || filas[0].querySelector('td').textContent.includes('No hay')) {
                alert("No hay calificaciones ni alumnos cargados para procesar.");
                return;
            }

            filas.forEach(fila => {
                const inputNota = fila.querySelector('.input-nota');
                const inputPuntos = fila.querySelector('.input-puntos');
                const inputTotal = fila.querySelector('.input-total');
                
                
                if (inputNota && !inputNota.hasAttribute('disabled')) {
                    listaCalificaciones.push({
                        matricula_id: parseInt(inputNota.dataset.matricula, 10),
                        materia_id: parseInt(materiaId, 10),
                        tipo_examen: tipoExamen,
                        puntos_obtenidos: parseInt(inputPuntos.value, 10) || 0,
                        puntos_total: parseInt(inputTotal.value, 10) || 40, // 🌟 Se guarda el valor dinámico de la celda
                        
                        nota: parseInt(inputNota.value, 10) || 1,
                        estado: "ACTIVO"
                    });
                }
            });

            if (listaCalificaciones.length === 0) {
                alert("No hay registros activos habilitados para ser guardados.");
                return;
            }

            fetch(`${API_URL}/admin/guardar_calificaciones`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ calificaciones: listaCalificaciones })
            })
            .then(res => {
                if (!res.ok) throw new Error("Error en la solicitud de guardado");
                return res.json();
            })
            .then(data => {
                if (data.success) {
                    alert("🎉 ¡Calificaciones guardadas de forma masiva en la Base de Datos!");
                    cargarListaAlumnosPlanilla(materiaId);
                } else {
                    alert("⚠️ Error: " + data.mensaje);
                }
            })
            .catch(err => {
                console.error("Error al persistir calificaciones:", err);
                alert("Hubo un fallo de comunicación con el servidor al intentar guardar.");
            });
        });
    }
});
function prepararYDescargarPDF() {
    const selectMateria = document.getElementById('select-materia');
    const materiaTexto = selectMateria ? selectMateria.options[selectMateria.selectedIndex]?.text : 'MATERIA';
    
    const selectTipoExamen = document.getElementById('select-tipo-examen');
    const tipoExamen = selectTipoExamen ? selectTipoExamen.value : 'EXAMEN PARCIAL';

    const filas = document.querySelectorAll('#tabla-alumnos-notas-body tr');
    
    if (filas.length === 0) {
        alert("⚠️ No hay datos de alumnos cargados en la tabla para imprimir.");
        return;
    }

    let filasHTML = '';

    filas.forEach((fila, index) => {
        if (fila.cells.length < 5) return;

        const cedula = fila.cells[1]?.innerText.trim() || '';
        const alumno = fila.cells[2]?.innerText.trim() || '';
        
        const inputPuntaje = fila.querySelector('input[type="number"]');
        const puntajeObtenido = inputPuntaje ? inputPuntaje.value : (fila.cells[3]?.innerText.trim() || '0');
        
        const inputTotal = fila.cells[4]?.querySelector('input');
        const puntajeTotal = inputTotal ? inputTotal.value : (fila.cells[4]?.innerText.trim() || '40');
        
        const inputCalificacion = fila.cells[5]?.querySelector('input');
        const calificacion = inputCalificacion ? inputCalificacion.value : (fila.cells[5]?.innerText.trim() || '1');

        filasHTML += `
            <tr>
                <td style="text-align: center;">${index + 1}</td>
                <td style="text-align: center;">${cedula}</td>
                <td style="text-transform: uppercase;"><strong>${alumno}</strong></td>
                <td style="text-align: center;">${puntajeObtenido} / ${puntajeTotal}</td>
                <td style="text-align: center; font-weight: bold; font-size: 14px;">${calificacion}</td>
            </tr>
        `;
    });

    const contenidoVentana = `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Acta de Calificaciones - IFD Santa Clara</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 30px; color: #1e293b; }
                .header { text-align: center; margin-bottom: 25px; border-bottom: 2px solid #003366; padding-bottom: 12px; }
                .header h1 { margin: 0; color: #003366; font-size: 22px; text-transform: uppercase; }
                .header h3 { margin: 6px 0 0 0; color: #475569; font-size: 15px; font-weight: normal; }
                .info-meta { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 13px; color: #334155; }
                table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                th, td { border: 1px solid #cbd5e1; padding: 10px; font-size: 13px; }
                th { background-color: #003366; color: white; text-transform: uppercase; font-size: 12px; letter-spacing: 0.5px; }
                tr:nth-child(even) { background-color: #f8fafc; }
                .firmas { margin-top: 70px; display: flex; justify-content: space-around; text-align: center; }
                .linea-firma { border-top: 1px solid #000; width: 220px; padding-top: 5px; font-size: 12px; color: #334155; }
                @media print {
                    .no-print { display: none; }
                    body { margin: 0; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="margin-bottom: 20px; text-align: right;">
                <button onclick="window.print()" style="background: #003366; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: bold;">
                    🖨️ Imprimir / Guardar en PDF
                </button>
            </div>

            <div class="header">
                <h1>IFD - SANTA CLARA</h1>
                <h3>ACTA OFICIAL DE CALIFICACIONES</h3>
            </div>

            <div class="info-meta">
                <div>
                    <p style="margin: 3px 0;"><strong>Materia:</strong> ${materiaTexto}</p>
                    <p style="margin: 3px 0;"><strong>Evaluación:</strong> ${tipoExamen}</p>
                </div>
                <div style="text-align: right;">
                    <p style="margin: 3px 0;"><strong>Fecha de Emisión:</strong> ${new Date().toLocaleDateString('es-PY')}</p>
                    <p style="margin: 3px 0;"><strong>Total Alumnos:</strong> ${filas.length}</p>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th style="width: 50px;">Nº</th>
                        <th style="width: 130px;">C.I. N°</th>
                        <th>Nombre y Apellido</th>
                        <th style="width: 140px;">Puntaje</th>
                        <th style="width: 110px;">Calificación</th>
                    </tr>
                </thead>
                <tbody>
                    ${filasHTML}
                </tbody>
            </table>

            <div class="firmas">
                <div class="linea-firma">Firma del Docente</div>
                <div class="linea-firma">Secretaría Académica</div>
            </div>

            <script>
                window.onload = () => {
                    setTimeout(() => { window.print(); }, 400);
                };
            </script>
        </body>
        </html>
    `;

    const ventana = window.open('', '_blank');
    ventana.document.write(contenidoVentana);
    ventana.document.close();
}