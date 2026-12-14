// ============================================================================
// OBSERVATORIO NACIONAL OBRAS POR IMPUESTOS (OxI) — PERÚ
// Arquitectura WebGIS Abierta (Sin muro de login al ingreso)
// ============================================================================

// 1. INICIALIZAR MAPA BASE OSCURO / EJECUTIVO (CARTO DARK MATTER)
const map = L.map('map', { zoomControl: false }).setView([-9.8, -75.0], 5.5);
L.control.zoom({ position: 'bottomright' }).addTo(map);

L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO | Datos Abiertos: PROINVERSIÓN / MEF Invierte.pe',
    maxZoom: 19
}).addTo(map);

// 2. COLORES E ICONOS POR SECTOR
const SECTOR_CONFIG = {
    "Transportes": { color: "#38bdf8", icon: "🛣️" },
    "Saneamiento": { color: "#06b6d4", icon: "💧" },
    "Salud":       { color: "#10b981", icon: "🏥" },
    "Educación":   { color: "#f59e0b", icon: "🎓" },
    "Energía":     { color: "#a855f7", icon: "⚡" }
};

let markersLayer = L.layerGroup().addTo(map);
let proyectosFiltrados = [...PROYECTOS_OXI_PERU];
let indiceOportunidadActual = 0;

// 3. RENDERIZAR MAPA, KPIs, GRÁFICO DE BARRAS Y LISTA
function actualizarObservatorio() {
    const macro = document.getElementById('filterMacroregion').value;
    const estado = document.getElementById('filterEstado').value;
    const activePill = document.querySelector('#sectorPills .pill.active');
    const sector = activePill ? activePill.dataset.sector : 'TODOS';

    proyectosFiltrados = PROYECTOS_OXI_PERU.filter(p => {
        const okMacro = (macro === 'TODAS') || (p.macroregion === macro);
        const okSector = (sector === 'TODOS') || (p.sector === sector);
        const okEstado = (estado === 'TODOS') || (p.estado === estado);
        return okMacro && okSector && okEstado;
    });

    // Actualizar KPIs
    const sumaMonto = proyectosFiltrados.reduce((acc, item) => acc + item.montoMillones, 0);
    document.getElementById('kpiMontoTotal').textContent = `S/ ${sumaMonto.toLocaleString('es-PE', { maximumFractionDigits: 1 })} M`;
    document.getElementById('kpiProyectosCount').textContent = `${proyectosFiltrados.length} proyectos en vista`;

    // Renderizar marcadores
    markersLayer.clearLayers();
    const listContainer = document.getElementById('projectListContainer');
    listContainer.innerHTML = '';

    proyectosFiltrados.forEach((proj) => {
        const cfg = SECTOR_CONFIG[proj.sector] || { color: "#10b981", icon: "📍" };
        const divIcon = L.divIcon({
            className: 'custom-oxi-marker',
            html: `<div class="oxi-pin" style="background:${cfg.color};">${cfg.icon}</div>`,
            iconSize: [28, 28],
            iconAnchor: [14, 14]
        });

        const marker = L.marker([proj.lat, proj.lng], { icon: divIcon });
        marker.on('click', () => seleccionarProyecto(proj));
        markersLayer.addLayer(marker);

        // Tarjeta en lista izquierda
        const item = document.createElement('div');
        item.className = 'proj-item';
        item.style.borderLeftColor = cfg.color;
        item.innerHTML = `
            <div class="proj-item-title">${cfg.icon} ${proj.titulo}</div>
            <div class="proj-item-sub">
                <span>${proj.region} • ${proj.estado}</span>
                <strong style="color:#10b981;">S/ ${proj.montoMillones} M</strong>
            </div>
        `;
        item.addEventListener('click', () => {
            map.flyTo([proj.lat, proj.lng], 11, { duration: 1.2 });
            seleccionarProyecto(proj);
        });
        listContainer.appendChild(item);
    });

    renderizarGraficoSectores(proyectosFiltrados);
}

function renderizarGraficoSectores(lista) {
    const container = document.getElementById('sectorBarsContainer');
    const totales = {};
    let maxVal = 1;

    lista.forEach(p => {
        totales[p.sector] = (totales[p.sector] || 0) + p.montoMillones;
        if (totales[p.sector] > maxVal) maxVal = totales[p.sector];
    });

    const entries = Object.entries(totales).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
        container.innerHTML = '<div style="font-size:11px; color:#94a3b8;">Sin proyectos para este filtro.</div>';
        return;
    }

    container.innerHTML = entries.map(([sec, val]) => {
        const pct = Math.round((val / maxVal) * 100);
        return `
            <div class="bar-row">
                <div class="bar-meta">
                    <span>${sec}</span>
                    <strong>S/ ${val.toFixed(1)} M</strong>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            </div>
        `;
    }).join('');
}

function seleccionarProyecto(proj) {
    document.getElementById('spSectorTag').textContent = `${proj.sector.toUpperCase()} • ${proj.estado.toUpperCase()}`;
    document.getElementById('spTitle').textContent = proj.titulo;
    document.getElementById('spEntity').textContent = `${proj.entidad} — ${proj.detalle}`;
    document.getElementById('spMonto').textContent = `S/ ${proj.montoMillones} M`;
    document.getElementById('spRegion').textContent = proj.region;
    document.getElementById('spCui').textContent = proj.cui;
}

// 4. BOTÓN DE CURIOSIDAD: "EXPLORAR OPORTUNIDAD"
document.getElementById('btnExplorarOportunidad').addEventListener('click', () => {
    if (proyectosFiltrados.length === 0) return;
    if (indiceOportunidadActual >= proyectosFiltrados.length) indiceOportunidadActual = 0;
    const proj = proyectosFiltrados[indiceOportunidadActual];
    indiceOportunidadActual++;

    map.flyTo([proj.lat, proj.lng], 11, { duration: 1.3 });
    seleccionarProyecto(proj);
});

// 5. SIMULADOR DE RUTA CRÍTICA LEY N.° 29230
window.calcularRutaOxI = function() {
    const entidad = document.getElementById('simEntidad').value;
    const madurez = document.getElementById('simMadurez').value;
    const box = document.getElementById('simResultBox');

    const cert = entidad === 'GN' ? 'CIPGN (Gobierno Nacional)' : 'CIPRL (Gobierno Regional / Local)';
    let resumen = '';

    if (madurez === 'IDEA') {
        resumen = `
            <strong>⏳ Horizonte Estimado: 9 a 14 meses hasta inicio de obra</strong><br>
            • Priorización en Consejo Regional/Concejo y Comité Especial (25–40 días hábiles).<br>
            • Informe Previo de Contraloría General (hasta 10 días hábiles).<br>
            • Proceso de selección, convenio y elaboración de Expediente Técnico.<br>
            <em>Instrumento de pago:</em> ${cert}.
        `;
    } else if (madurez === 'ACTOS') {
        resumen = `
            <strong>⏳ Horizonte Estimado: 4 a 7 meses hasta inicio de obra</strong><br>
            • Convocatoria pública y adjudicación de Empresa Privada Financista (30–45 días hábiles).<br>
            • Suscripción de Convenio de Inversión y contratación de Supervisión.<br>
            <em>Punto crítico:</em> Verificar saneamiento físico-legal del terreno antes de firma.
        `;
    } else {
        resumen = `
            <strong>🚀 Horizonte Estimado: 60 a 90 días hasta inicio de obra</strong><br>
            • Expediente Técnico ya aprobado en Banco de Inversiones (Invierte.pe).<br>
            • Selección directa de financista/ejecutor y emisión trimestral de ${cert} por avance de obra.
        `;
    }
    box.innerHTML = resumen;
};

// 6. EVENTOS DE FILTROS Y MODALES
document.getElementById('filterMacroregion').addEventListener('change', actualizarObservatorio);
document.getElementById('filterEstado').addEventListener('change', actualizarObservatorio);
document.querySelectorAll('#sectorPills .pill').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#sectorPills .pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        actualizarObservatorio();
    });
});

window.togglePanel = function(id) {
    document.getElementById(id).classList.toggle('collapsed');
};

window.abrirModal = function(id) {
    document.getElementById(id).style.display = 'flex';
};

window.cerrarModal = function(id) {
    document.getElementById(id).style.display = 'none';
};

// 7. CONTADOR DE VISITAS LIBRE (SIN LOGIN) Y ENVÍO DE CONTACTO
let visitasLocal = parseInt(localStorage.getItem('oxi_visitas_demo') || '128', 10);
if (!sessionStorage.getItem('oxi_sesion_contada')) {
    visitasLocal += 1;
    localStorage.setItem('oxi_visitas_demo', String(visitasLocal));
    sessionStorage.setItem('oxi_sesion_contada', 'true');
}
document.getElementById('visitCounterText').textContent = `👁️ ${visitasLocal.toLocaleString('es-PE')}`;

window.enviarMensajeContacto = function() {
    const name = document.getElementById('contactName').value.trim();
    const email = document.getElementById('contactEmail').value.trim();
    const msg = document.getElementById('contactMsg').value.trim();
    const fb = document.getElementById('contactFeedback');

    if (!name || !email || !msg) {
        fb.style.color = '#f59e0b';
        fb.textContent = 'Por favor completa tu nombre, correo y mensaje.';
        return;
    }
    fb.style.color = '#10b981';
    fb.textContent = '✅ ¡Mensaje registrado! (Listo para conectar con tu colección Firestore)';
    setTimeout(() => {
        cerrarModal('modalContacto');
        fb.textContent = '';
    }, 1600);
};

// Inicializar vista
actualizarObservatorio();
calcularRutaOxI();
