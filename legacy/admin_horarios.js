const API_BASE_URL = "/api";
let listaMateriasGlobal = [];

document.addEventListener('DOMContentLoaded', () => {
    cargarGrillaHorarios();
    inicializarEventosFormulario();
});

// 🔄 1. Traemos las materias desde el servidor (con su día y hora si ya tienen)
async function cargarGrillaHorarios() {
    try {
        const res = await fetch(`${API_BASE_URL}/admin/obtener_cursos`);
        if (!res.ok) throw new Error("Fallo al conectar con el servidor");
        
        listaMateriasGlobal = await res.json();
        renderizarTablaHorarios();
        cargarMateriasEnSelectModal(); // Llenamos el combo del modal
    } catch (error) {
        console.error("❌ Error cargando la planificación:", error);
    }
}

// 🗓️ 2. Pintamos la matriz agrupando las materias por día y hora
function renderizarTablaHorarios() {
    const bloques = ['18:00 - 18:45', '18:45 - 19:30', '19:40 - 20:25', '20:25 - 21:10'];
    const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
    
    const tbody = document.getElementById('tabla-horarios-cuerpo'); 
    if (!tbody) return;
    tbody.innerHTML = "";

    bloques.forEach(bloque => {
        const tr = document.createElement('tr');
        
        // Columna de la Hora
        let filaHTML = `<td><strong>${bloque}</strong></td>`;
        
        // Recorremos cada día de la semana
        dias.forEach(dia => {
            // Buscamos todas las materias asignadas a este Día y esta Hora
            const materiasEnCelda = listaMateriasGlobal.filter(m => 
                m.dia_semana && m.dia_semana.toLowerCase() === dia.toLowerCase() && m.bloque_hora === bloque
            );

            filaHTML += `<td style="padding: 10px; vertical-align: top; min-width: 140px;">`;
            
            if (materiasEnCelda.length > 0) {
                filaHTML += `<div style="display: flex; flex-direction: column; gap: 8px;">`;
                
                materiasEnCelda.forEach(m => {
                    filaHTML += `
                        <div style="background: #e0f2fe; border: 1px solid #0284c7; padding: 8px; border-radius: 6px; position: relative; font-size: 0.8rem; text-align: left; color: #0369a1; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                            
                            <div style="position: absolute; top: 4px; right: 4px;">
                                <button onclick="quitarDeHorario('${m.id}')" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 0.85rem;" title="Quitar de este bloque">
                                    <i class="fas = fa-times-circle"></i>
                                </button>
                            </div>
                            
                            <div style="font-weight: bold; margin-bottom: 3px; max-width: 85%; text-transform: uppercase; line-height: 1.1;">${m.materia}</div>
                            <div style="color: #475569; font-size: 0.75rem;"><i class="fas fa-user-tie" style="font-size:0.7rem;"></i> ${m.profesor || 'No asignado'}</div>
                            <div style="font-size: 0.7rem; color: #64748b; margin-top: 2px;">Carrera: ${m.carrera || 'General'}</div>
                            ${m.semestre ? `<div style="font-size: 0.7rem; font-weight: bold; color: #0f172a; margin-top: 2px;">${m.semestre}° Semestre</div>` : ''}
                        </div>
                    `;
                });
                
                filaHTML += `</div>`;
            } else {
                filaHTML += `<div style="border: 1px dashed #cbd5e1; background: #f8fafc; color: #94a3b8; padding: 15px; border-radius: 6px; text-align: center; font-size: 0.8rem;">---</div>`;
            }
            
            filaHTML += `</td>`;
        });

        tr.innerHTML = filaHTML;
        tbody.appendChild(tr);
    });
}

// 📂 3. Cargar el listado completo de materias dentro del select del Modal
function cargarMateriasEnSelectModal() {
    const selectMateria = document.getElementById('horario-materia');
    if (!selectMateria) return;

    // Mapeamos las materias de la lista global
    const opciones = listaMateriasGlobal.map(m => {
        const infoExtra = m.profesor ? ` (Prof. ${m.profesor})` : ' (Sin Docente)';
        return `<option value="${m.id}">${m.materia.toUpperCase()}${infoExtra}</option>`;
    }).join('');

    selectMateria.innerHTML = '<option value="">-- Seleccionar Materia --</option>' + opciones;
}

// 🔓 4. Funciones de control del Modal (Abrir / Cerrar)
window.abrirModalHorario = () => {
    const modal = document.getElementById('modal-horario');
    if (modal) modal.style.display = 'flex';
};

window.cerrarModalHorario = () => {
    const modal = document.getElementById('modal-horario');
    if (modal) {
        modal.style.display = 'none';
        document.getElementById('form-cargar-horario').reset(); // Limpia los campos
    }
};

// 💾 5. Procesar el formulario del Modal para guardar en la BD
function inicializarEventosFormulario() {
    const form = document.getElementById('form-cargar-horario');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const idMateria = document.getElementById('horario-materia').value;
        const diaSeleccionado = document.getElementById('horario-dia').value;
        const bloqueSeleccionado = document.getElementById('horario-bloque').value;

        // Buscamos la información de la materia elegida en nuestra lista global
        const materiaExistente = listaMateriasGlobal.find(m => m.id.toString() === idMateria.toString());
        if (!materiaExistente) return;

        // Armamos el objeto para enviarle al servidor
        const datosActualizados = {
            materia: materiaExistente.materia,
            carrera_id: materiaExistente.carrera_id,
            docente_id: materiaExistente.docente_id,
            semestre: materiaExistente.semestre,
            dia_semana: diaSeleccionado,   // 👈 Guardamos el día elegido
            bloque_hora: bloqueSeleccionado // 👈 Guardamos la hora elegida
        };

        try {
            // Reutilizamos el endpoint app.put('/api/admin/actualizar_curso/:id') que ya sabe guardar todo
            const res = await fetch(`${API_BASE_URL}/admin/actualizar_curso/${idMateria}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datosActualizados)
            });

            if (res.ok) {
                cerrarModalHorario(); // Cerramos el modal elegante
                cargarGrillaHorarios(); // Refrescamos la grilla al instante
            } else {
                alert("❌ No se pudo guardar la asignación horaria.");
            }
        } catch (error) {
            console.error("Error al asignar horario:", error);
        }
    });
}

// 🗑️ 6. Botón de la equis para remover una materia de la grilla (deja día y hora en NULL)
window.quitarDeHorario = async (id) => {
    if (confirm("¿Estás seguro de quitar esta materia de este bloque de horas?")) {
        try {
            const res = await fetch(`${API_BASE_URL}/admin/actualizar_curso_horario/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dia_semana: null, bloque_hora: null })
            });
            if (res.ok) {
                cargarGrillaHorarios();
            }
        } catch (error) {
            console.error("Error al remover horario:", error);
        }
    }
};