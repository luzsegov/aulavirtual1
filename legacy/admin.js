(function protegerPanel() {
    const estaLogueado = localStorage.getItem('usuarioLogueado');
    const rol = localStorage.getItem('rolUsuario') ? localStorage.getItem('rolUsuario').toLowerCase().trim() : '';

    if (!estaLogueado || estaLogueado !== 'true') {
        localStorage.clear();
        window.location.href = 'login.html';
        return; 
    }

    if (rol !== 'admin' && rol !== 'administrador') {
        localStorage.clear();
        alert('⛔ Acceso denegado: No tienes permisos de Administrador para ver este panel.');
        window.location.href = 'login.html';
        return; 
    }
})();


document.addEventListener('DOMContentLoaded', () => {
    const userNameElement = document.getElementById('user-name');
    if (userNameElement) {
        const nombreReal = localStorage.getItem('nombreUsuario');
        userNameElement.textContent = nombreReal || "Admin Santa Clara";
    }

    // Cargar contadores del panel de administrador
    cargarContadores();
});

// Función para cargar los contadores desde el backend
async function cargarContadores() {
    try {
        const response = await fetch('/api/contadores');
        
        if (!response.ok) {
            throw new Error('Error al obtener contadores');
        }

        // Verificar content-type antes de parsear JSON
        const contentType = response.headers.get('content-type') || '';
        let datos = null;
        if (contentType.includes('application/json')) {
            datos = await response.json();
        } else {
            throw new Error('Respuesta del servidor no es JSON');
        }

        /* 🎯 VALIDACIÓN DE SEGURIDAD EN FRONTEND: 
           Evita que JavaScript se rompa si un ID no coincide exactamente en el HTML */
        const elU = document.getElementById('count-usuarios');
        const elA = document.getElementById('count-alumnos');
        const elD = document.getElementById('count-docentes');
        
        // 🔍 REVISIÓN DE MATRÍCULAS: Buscamos por los tres posibles nombres que tenga tu HTML
        const elM = document.getElementById('count-matriculas') || 
                    document.getElementById('panel-matriculas') || 
                    document.getElementById('cant-matriculas');

        if (elU) elU.textContent = datos.usuarios || 0;
        if (elA) elA.textContent = datos.alumnos || 0;
        if (elD) elD.textContent = datos.docentes || 0;
        if (elM) elM.textContent = datos.matriculas || 0; // 👈 Inyecta el valor de la consulta exitosa

        const msgEl = document.getElementById('contador-msg');
        if (msgEl) msgEl.textContent = '';
    } catch (error) {
        console.error('Error al cargar contadores:', error);
        
        const fallback = '-';
        const elU = document.getElementById('count-usuarios');
        const elA = document.getElementById('count-alumnos');
        const elD = document.getElementById('count-docentes');
        const elM = document.getElementById('count-matriculas') || 
                    document.getElementById('panel-matriculas') || 
                    document.getElementById('cant-matriculas');
                    
        if (elU) elU.textContent = fallback;
        if (elA) elA.textContent = fallback;
        if (elD) elD.textContent = fallback;
        if (elM) elM.textContent = fallback;

        const msgEl = document.getElementById('contador-msg');
        if (msgEl) msgEl.textContent = 'No fue posible cargar los contadores. Verifique la conexión con la base de datos.';
    }
}

// Exponer función de cierre de sesión y conectar botón(s)
function cerrarSesion() {
    localStorage.clear();
    window.location.href = 'login.html';
}

window.cerrarSesion = cerrarSesion;

document.addEventListener('DOMContentLoaded', () => {
    const logoutBtns = document.querySelectorAll('.logout-btn');
    logoutBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            cerrarSesion();
        });
    });

    const btnCerrar = document.getElementById('btnCerrarSesion');
    if (btnCerrar) {
        btnCerrar.addEventListener('click', (e) => {
            e.preventDefault();
            cerrarSesion();
        });
    }
});