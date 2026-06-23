const API_BASE_URL = "/api"; // Ruta relativa para evitar bloqueos de puertos en localhost

const parametrosUrl = new URLSearchParams(window.location.search);
const tareaId = parametrosUrl.get('tarea_id');
const tareaTitulo = parametrosUrl.get('titulo');
const tablaCuerpo = document.getElementById('tabla-entregas-cuerpo');

document.addEventListener('DOMContentLoaded', () => {
    if (!tareaId) {
        tablaCuerpo.innerHTML = `<tr><td colspan="7" class="estado-carga" style="color:red;">⚠️ Error: No se especificó ninguna tarea.</td></tr>`;
        return;
    }
    // Asigna dinámicamente el título de la guía en el banner azul
    document.getElementById('nombre-tarea-evaluar').innerText = tareaTitulo || `Evaluación de Tarea #${tareaId}`;
    cargarEstudiantesEntregas();
});

async function cargarEstudiantesEntregas() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/obtener_entregas_tarea?tarea_id=${tareaId}`);
        const entregas = await respuesta.json();

        if (!respuesta.ok || entregas.length === 0) {
            tablaCuerpo.innerHTML = `<tr><td colspan="7" class="estado-carga">No se encontraron entregas para esta tarea todavía.</td></tr>`;
            return;
        }

        tablaCuerpo.innerHTML = "";

        entregas.forEach((ent) => {
            const tr = document.createElement('tr');
            const rutaCompletaArchivo = `/uploads/${ent.archivo_ruta}`;
            
            // Estado visual de la revisión
            const estadoTexto = ent.calificado 
                ? `<span style="color: #16a34a; font-weight:bold;"><i class="fas fa-check-circle"></i> Calificado</span>` 
                : `<span style="color: #ea580c; font-weight:bold;"><i class="fas fa-clock"></i> Pendiente</span>`;

            tr.innerHTML = `
                <td><strong>${ent.alumno_nombre || 'Estudiante'}</strong></td>
                <td><i class="far fa-clock"></i> ${ent.fecha_entrega}</td>
                <td><small style="color: #64748b; font-style: italic;">Entrega de guía de clase</small></td>
                <td>
                    <a href="${rutaCompletaArchivo}" target="_blank" class="btn-ver-archivo" style="background-color: #003366; color: white; padding: 6px 12px; border-radius: 4px; text-decoration: none; font-size: 0.85rem; font-weight: bold; display: inline-flex; align-items: center; gap: 6px;">
                        <i class="fas fa-file-pdf"></i> Ver Archivo
                    </a>
                </td>
                <td>
                    <input type="number" id="puntos-${ent.id}" style="width: 70px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; text-align: center; font-weight: bold; ${ent.calificado ? 'background:#f1f5f9;' : ''}" value="${ent.calificado ? 5 : 0}" min="0" max="100" ${ent.calificado ? 'disabled' : ''}>
                </td>
                <td>
                    ${estadoTexto}
                </td>
                <td>
                    <button type="button" 
                        id="btn-guardar-${ent.id}"
                        style="background-color: ${ent.calificado ? '#475569' : '#28a745'}; color: white; border: none; padding: 7px 14px; border-radius: 4px; cursor: ${ent.calificado ? 'not-allowed' : 'pointer'}; font-weight: bold;" 
                        onclick="marcarComoRevisado('${ent.id}')"
                        ${ent.calificado ? 'disabled' : ''}>
                        <i class="fas ${ent.calificado ? 'fa-check' : 'fa-save'}"></i> ${ent.calificado ? 'Revisado' : 'Guardar Nota'}
                    </button>
                </td>
            `;
            tablaCuerpo.appendChild(tr);
        });

    } catch (error) {
        console.error("Error al sincronizar la tabla de entregas:", error);
        tablaCuerpo.innerHTML = `<tr><td colspan="7" class="estado-carga" style="color:red;">⚠️ Error de conexión al sincronizar la tabla.</td></tr>`;
    }
}

window.marcarComoRevisado = async (entregaId) => {
    const puntosIngresados = document.getElementById(`puntos-${entregaId}`).value;
    const botonAmanio = document.getElementById(`btn-guardar-${entregaId}`);

    try {
        // Deshabilitamos el botón inmediatamente para evitar que hagan doble clic rápido
        if (botonAmanio) botonAmanio.disabled = true;

        const respuesta = await fetch(`${API_BASE_URL}/corregir_entrega`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ entrega_id: entregaId })
        });

        const resultado = await respuesta.json();

        if (respuesta.ok && resultado.success) {
            alert(`¡Puntaje de (${puntosIngresados}) guardado con éxito para esta guía!`);
            cargarEstudiantesEntregas(); // Recarga la grilla para aplicar los nuevos estilos de bloqueado
        } else {
            alert(resultado.error || "No se pudo guardar la nota.");
            if (botonAmanio) botonAmanio.disabled = false; // Lo rehabilitamos si falló el servidor
        }
    } catch (error) {
        console.error("Error al calificar:", error);
        alert("Error de red al intentar guardar.");
        if (botonAmanio) botonAmanio.disabled = false;
    }
};