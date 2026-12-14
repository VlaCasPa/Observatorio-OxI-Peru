// ============================================================================
// OBSERVATORIO NACIONAL OBRAS POR IMPUESTOS (OxI) — PERÚ
// Arquitectura WebGIS Abierta con Capas Google Maps + GeoJSON Departamental
// ============================================================================

// 1. INICIALIZAR MAPA BASE CON CAPAS DE GOOGLE MAPS
const map = L.map('map', { zoomControl: false }).setView([-9.8, -75.0], 5.5);
L.control.zoom({ position: 'bottomright' }).addTo(map);

const googleHybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '&copy; Google Maps | Datos Abiertos: PROINVERSIÓN / MEF Invierte.pe'
});

const googleStreets = L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '&copy; Google Maps | Datos Abiertos: PROINVERSIÓN / MEF Invierte.pe'
});

const googleTerrain = L.tileLayer('https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '&copy; Google Maps | Datos Abiertos: PROINVERSIÓN / MEF Invierte.pe'
});

const cartoDark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap &copy; CARTO | Datos Abiertos: PROINVERSIÓN / MEF Invierte.pe'
});

// Capa activa por defecto
googleHybrid.addTo(map);

// Selector de capas base en la esquina inferior izquierda
const baseMaps = {
    "🛰️ Google Híbrido": googleHybrid,
    "🗺️ Google Calles": googleStreets,
    "⛰️ Google Relieve": googleTerrain,
    "🌑 Modo Oscuro Ejecutivo": cartoDark
};
L.control.layers(baseMaps, null, { position: 'bottomleft' }).addTo(map);

// Mapeo automático de Departamento -> Macroregión del selector
const DEP_TO_MACROREGION = {
    "TUMBES": "NORTE", "PIURA": "NORTE", "LAMBAYEQUE": "NORTE", "LA LIBERTAD": "NORTE", "ANCASH": "NORTE", "ÁNCASH": "NORTE", "CAJAMARCA": "NORTE",
    "JUNIN": "CENTRO", "JUNÍN": "CENTRO", "HUANUCO": "CENTRO", "HUÁNUCO": "CENTRO", "PASCO": "CENTRO", "HUANCAVELICA": "CENTRO", "ICA": "CENTRO", "AYACUCHO": "CENTRO",
    "AREQUIPA": "SUR", "CUSCO": "SUR", "MOQUEGUA": "SUR", "TACNA": "SUR", "PUNO": "SUR", "APURIMAC": "SUR", "APURÍMAC": "SUR",
    "LORETO": "ORIENTE", "SAN MARTIN": "ORIENTE", "SAN MARTÍN": "ORIENTE", "UCAYALI": "ORIENTE", "AMAZONAS": "ORIENTE", "MADRE DE DIOS": "ORIENTE",
    "LIMA": "LIMA", "CALLAO": "LIMA"
};

// Helper inteligente para extraer el nombre del departamento sin importar el nombre de columna
function obtenerNombreDepartamento(props) {
    if (!props) return null;
    const candidatos = ['DEPARTAMENTO', 'departamento', 'Departamento', 'NOMBDEP', 'nombdep', 'NAME_1', 'NAME', 'name', 'NOMBRE', 'nombre'];
    for (const key of candidatos) {
        if (props[key] && typeof props[key] === 'string' && props[key].trim() !== '') {
            return props[key].trim().toUpperCase();
        }
    }
    // Búsqueda de respaldo en cualquier propiedad de texto que coincida con un departamento del Perú
    for (const val of Object.values(props)) {
        if (typeof val === 'string') {
            const limpio = val.trim().toUpperCase();
            if (DEP_TO_MACROREGION[limpio]) return limpio;
        }
    }
    return null;
}

// 2. CARGAR CAPA GEOJSON DE DEPARTAMENTOS DEL PERÚ
let geojsonLayer;

async function cargarCapaDepartamentos() {
    // Intenta cargar primero el archivo simplificado o el nombre alternativo en el repo
    const rutasPosibles = ['peru_departamentos.geojson', 'departamentos_peru.geojson'];
    let data = null;

    for (const ruta of rutasPosibles) {
        try {
            const res = await fetch(ruta);
            if (res.ok) {
                data = await res.json();
                console.info(`GeoJSON cargado correctamente desde: ${ruta}`);
                break;
            }
        } catch (e) {
            // Continúa con la siguiente ruta
        }
    }

    if (!data) {
        console.warn('No se encontró ningún archivo GeoJSON de departamentos en la raíz.');
        return;
    }

    // Deduplicar departamentos repetidos para evitar polígonos superpuestos
    const departamentosVistos = new Set();
    const featuresUnicos = (data.features || []).filter((feature, idx) => {
        const dep = obtenerNombreDepartamento(feature.properties);
        if (!dep) return true; // Si no tiene atributo, lo conserva para no dejar huecos
        if (departamentosVistos.has(dep)) return false;
        departamentosVistos.add(dep);
        return true;
    });

    const geojsonLimpio = {
        type: "FeatureCollection",
        features: featuresUnicos
    };

    geojsonLayer = L.geoJSON(geojsonLimpio, {
        style: function () {
            return {
                color: '#10b981',       // Borde verde esmeralda
                weight: 1.6,
                opacity: 0.9,
                fillColor: '#0f172a',   // Relleno oscuro translúcido
                fillOpacity: 0.18
            };
        },
        onEachFeature: function (feature, layer) {
            const nombreDep = obtenerNombreDepartamento(feature.properties);
            const etiquetaTitulo = nombreDep ? `🇵🇪 DEPARTAMENTO DE ${nombreDep}` : '🇵🇪 DEPARTAMENTO DEL PERÚ';

            layer.bindTooltip(`<strong>${etiquetaTitulo}</strong><br><small>Clic para acercar y filtrar cartera</small>`, {
                sticky: true
            });

            layer.on({
                mouseover: (e) => {
                    e.target.setStyle({
                        weight: 3,
                        color: '#38bdf8',
                        fillOpacity: 0.35
                    });
                },
                mouseout: (e) => {
                    geojsonLayer.resetStyle(e.target);
                },
                click: (e) => {
                    map.fitBounds(e.target.getBounds(), { padding: [45, 45] });
                    if (nombreDep && DEP_TO_MACROREGION[nombreDep]) {
                        document.getElementById('filterMacroregion').value = DEP_TO_MACROREGION[nombreDep];
                        actualizarObservatorio();
                    }
                }
            });
        }
    }).addTo(map);

    geojsonLayer.bringToBack();
}

cargarCapaDepartamentos();

// 3. CONFIGURACIÓN DE COLORES E ICONOS POR SECTOR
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

// 4. RENDERIZAR MAPA, KPIs, GRÁFICO DE BARRAS Y LISTA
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

    const sumaMonto = proyectosFiltrados.reduce((acc, item) => acc + item.montoMillones, 0);
    document.getElementById('kpiMontoTotal').textContent = `S/ ${sumaMonto.toLocaleString('es-PE', { maximumFractionDigits: 1 })} M`;
    document.getElementById('kpiProyectosCount').textContent = `${proyectosFiltrados.length} proyectos en vista`;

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

// 5. BOTÓN DE CURIOSIDAD: "EXPLORAR OPORTUNIDAD"
document.getElementById('btnExplorarOportunidad').addEventListener('click', () => {
    if (proyectosFiltrados.length === 0) return;
    if (indiceOportunidadActual >= proyectosFiltrados.length) indiceOportunidadActual = 0;
    const proj = proyectosFiltrados[indiceOportunidadActual];
    indiceOportunidadActual++;

    map.flyTo([proj.lat, proj.lng], 11, { duration: 1.3 });
    seleccionarProyecto(proj);
});

// 6. SIMULADOR DE RUTA CRÍTICA LEY N.° 29230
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

// 7. EVENTOS DE FILTROS, PANELES Y MODALES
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

// 8. CONTADOR DE VISITAS LIBRE (SIN LOGIN) Y ENVÍO DE CONTACTO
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
