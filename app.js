// ============================================================================
// OBSERVATORIO NACIONAL OBRAS POR IMPUESTOS (OxI) — PERÚ
// War Room PMO: Google Maps Gris Tenue + Coropleta CIPRL + 25 Regiones
// ============================================================================

// 1. INICIALIZAR MAPA BASE CON GOOGLE MAPS (GRIS TENUE / RUTAS / SATELITAL)
const map = L.map('map', { zoomControl: false }).setView([-9.8, -75.0], 5.5);
L.control.zoom({ position: 'bottomright' }).addTo(map);

// Activar clase gris tenue por defecto sobre el contenedor del mapa
const mapContainer = document.getElementById('map');
mapContainer.classList.add('modo-tenue');

const CAPAS_BASE = {
    tenue: L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        attribution: '&copy; Google Maps (Gris Tenue) | Datos Abiertos: PROINVERSIÓN / MEF'
    }),
    rutas: L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        attribution: '&copy; Google Maps (Rutas) | Datos Abiertos: PROINVERSIÓN / MEF'
    }),
    satelite: L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        attribution: '&copy; Google Maps (Satelital) | Datos Abiertos: PROINVERSIÓN / MEF'
    })
};

let capaActiva = CAPAS_BASE.tenue.addTo(map);

window.cambiarMapaBase = function(tipo, btnElement) {
    if (!CAPAS_BASE[tipo]) return;

    // Activar o desactivar el filtro gris tenue según el botón elegido
    if (tipo === 'tenue') {
        mapContainer.classList.add('modo-tenue');
    } else {
        mapContainer.classList.remove('modo-tenue');
    }

    map.removeLayer(capaActiva);
    capaActiva = CAPAS_BASE[tipo].addTo(map);

    if (geojsonLayer) geojsonLayer.bringToFront();
    if (markersLayer) markersLayer.bringToFront();

    document.querySelectorAll('.bm-btn').forEach(b => b.classList.remove('active'));
    if (btnElement) btnElement.classList.add('active');
};

const DEP_TO_MACROREGION = {
    "TUMBES": "NORTE", "PIURA": "NORTE", "LAMBAYEQUE": "NORTE", "LA LIBERTAD": "NORTE", "ANCASH": "NORTE", "ÁNCASH": "NORTE", "CAJAMARCA": "NORTE",
    "JUNIN": "CENTRO", "JUNÍN": "CENTRO", "HUANUCO": "CENTRO", "HUÁNUCO": "CENTRO", "PASCO": "CENTRO", "HUANCAVELICA": "CENTRO", "ICA": "CENTRO", "AYACUCHO": "CENTRO",
    "AREQUIPA": "SUR", "CUSCO": "SUR", "MOQUEGUA": "SUR", "TACNA": "SUR", "PUNO": "SUR", "APURIMAC": "SUR", "APURÍMAC": "SUR",
    "LORETO": "ORIENTE", "SAN MARTIN": "ORIENTE", "SAN MARTÍN": "ORIENTE", "UCAYALI": "ORIENTE", "AMAZONAS": "ORIENTE", "MADRE DE DIOS": "ORIENTE",
    "LIMA": "LIMA", "CALLAO": "LIMA"
};

function obtenerNombreDepartamento(props) {
    if (!props) return null;
    const candidatos = ['DEPARTAMENTO', 'departamento', 'Departamento', 'NOMBDEP', 'nombdep', 'NAME_1', 'NAME', 'name', 'NOMBRE', 'nombre'];
    for (const key of candidatos) {
        if (props[key] && typeof props[key] === 'string' && props[key].trim() !== '') {
            return props[key].trim().toUpperCase();
        }
    }
    for (const val of Object.values(props)) {
        if (typeof val === 'string') {
            const limpio = val.trim().toUpperCase();
            if (DEP_TO_MACROREGION[limpio]) return limpio;
        }
    }
    return null;
}

function getColorTopeCIPRL(topeM) {
    return topeM >= 1000 ? '#059669' :
           topeM >= 700  ? '#10b981' :
           topeM >= 450  ? '#34d399' :
                           '#6ee7b7';
}

// 2. CARGAR CAPA GEOJSON CON COROPLETA DE TOPES CIPRL
let geojsonLayer;

async function cargarCapaDepartamentos() {
    const rutasPosibles = ['peru_departamentos.geojson', 'departamentos_peru.geojson'];
    let data = null;

    for (const ruta of rutasPosibles) {
        try {
            const res = await fetch(ruta);
            if (res.ok) {
                data = await res.json();
                break;
            }
        } catch (e) {}
    }

    if (!data) return;

    const departamentosVistos = new Set();
    const featuresUnicos = (data.features || []).filter((feature) => {
        const dep = obtenerNombreDepartamento(feature.properties);
        if (!dep) return true;
        if (departamentosVistos.has(dep)) return false;
        departamentosVistos.add(dep);
        return true;
    });

    geojsonLayer = L.geoJSON({ type: "FeatureCollection", features: featuresUnicos }, {
        style: function (feature) {
            const dep = obtenerNombreDepartamento(feature.properties);
            const infoCiprl = (typeof TOPES_CIPRL_REGIONES !== 'undefined' && dep) ? TOPES_CIPRL_REGIONES[dep] : null;
            const tope = infoCiprl ? infoCiprl.topeM : 300;

            return {
                color: '#0f172a',
                weight: 1.2,
                opacity: 0.9,
                fillColor: getColorTopeCIPRL(tope),
                fillOpacity: 0.36
            };
        },
        onEachFeature: function (feature, layer) {
            const nombreDep = obtenerNombreDepartamento(feature.properties);
            const infoCiprl = (typeof TOPES_CIPRL_REGIONES !== 'undefined' && nombreDep) ? TOPES_CIPRL_REGIONES[nombreDep] : null;

            const titulo = nombreDep ? `🇵🇪 DEPARTAMENTO DE ${nombreDep}` : '🇵🇪 DEPARTAMENTO DEL PERÚ';
            const detalleTope = infoCiprl
                ? `<br><span style="color:#059669;font-weight:700;">Tope CIPRL Ref.: S/ ${infoCiprl.topeM.toLocaleString('es-PE')} M</span> • Uso: ${infoCiprl.ejecutadoPct}%`
                : '';

            layer.bindTooltip(`<strong>${titulo}</strong>${detalleTope}<br><small>Clic para acercar y filtrar cartera</small>`, {
                sticky: true
            });

            layer.on({
                mouseover: (e) => {
                    e.target.setStyle({ weight: 2.8, color: '#38bdf8', fillOpacity: 0.58 });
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
    agregarLeyendaCoropleta();
}

function agregarLeyendaCoropleta() {
    const legend = L.control({ position: 'bottomleft' });
    legend.onAdd = function () {
        const div = L.DomUtil.create('div', 'ciprl-legend');
        div.style.cssText = 'background:rgba(15,23,42,0.88);backdrop-filter:blur(10px);border:1px solid rgba(148,163,184,0.25);border-radius:10px;padding:8px 11px;color:#f8fafc;font-size:11px;line-height:1.5;box-shadow:0 6px 20px rgba(0,0,0,0.4);';
        div.innerHTML = `
            <div style="font-weight:800;color:#38bdf8;margin-bottom:4px;font-size:10px;letter-spacing:0.04em;">TOPE CIPRL REGIONAL (MEF)</div>
            <div><span style="display:inline-block;width:10px;height:10px;background:#059669;border-radius:2px;margin-right:6px;"></span>&ge; S/ 1,000 M</div>
            <div><span style="display:inline-block;width:10px;height:10px;background:#10b981;border-radius:2px;margin-right:6px;"></span>S/ 700 – 999 M</div>
            <div><span style="display:inline-block;width:10px;height:10px;background:#34d399;border-radius:2px;margin-right:6px;"></span>S/ 450 – 699 M</div>
            <div><span style="display:inline-block;width:10px;height:10px;background:#6ee7b7;border-radius:2px;margin-right:6px;"></span>&lt; S/ 450 M</div>
        `;
        return div;
    };
    legend.addTo(map);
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
    document.getElementById('kpiProyectosCount').textContent = `${proyectosFiltrados.length} proyectos activos`;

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
    document.getElementById('spEntity').innerHTML = `
        ${proj.entidad} — ${proj.detalle}
        <br><a href="https://ofi5.mef.gob.pe/invierte/consultapublica/consultainversiones.aspx" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#38bdf8;font-weight:700;text-decoration:none;font-size:11px;">🔎 Verificar CUI ${proj.cui} en Invierte.pe (MEF) ↗</a>
    `;
    document.getElementById('spMonto').textContent = `S/ ${proj.montoMillones} M`;
    document.getElementById('spRegion').textContent = proj.region;
    document.getElementById('spCui').textContent = proj.cui;

    const forecastBox = document.getElementById('pmoForecastBox');
    const trimestresEst = proj.montoMillones > 300 ? 8 : proj.montoMillones > 120 ? 5 : 3;
    const cuotaTrimestral = (proj.montoMillones / trimestresEst).toFixed(1);
    const riesgo = proj.estado.includes('Adjudicado')
        ? '🟢 Bajo (En control de valorizaciones)'
        : proj.estado.includes('Convocatoria')
        ? '🟠 Medio (Validar absolución de consultas)'
        : '🟡 Moderado-Alto (Saneamiento e Informe CGR)';

    forecastBox.style.display = 'block';
    forecastBox.innerHTML = `
        <strong>📊 Analítica PMO & Flujo CIPRL/CIPGN:</strong><br>
        • <strong>Emisión Est.:</strong> ~S/ ${cuotaTrimestral} M / trimestre (${trimestresEst} hitos).<br>
        • <strong>Semáforo de Riesgo:</strong> ${riesgo}
    `;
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
            • Priorización en Consejo/Concejo y Comité Especial (25–40 días hábiles).<br>
            • Informe Previo de Contraloría General (hasta 10 días hábiles).<br>
            • Adjudicación, convenio y elaboración de Expediente Técnico.<br>
            <em>Instrumento de reconocimiento:</em> ${cert}.
        `;
    } else if (madurez === 'ACTOS') {
        resumen = `
            <strong>⏳ Horizonte Estimado: 4 a 7 meses hasta inicio de obra</strong><br>
            • Convocatoria pública y buena pro a Empresa Financista (30–45 días hábiles).<br>
            • Suscripción de Convenio de Inversión y contratación de Supervisión.<br>
            <em>Control PMBOK:</em> Verificar saneamiento físico-legal en línea base.
        `;
    } else {
        resumen = `
            <strong>🚀 Horizonte Estimado: 60 a 90 días hasta inicio de obra</strong><br>
            • Expediente Técnico viable y aprobado en Invierte.pe.<br>
            • Selección directa de ejecutor y emisión trimestral de ${cert} por avance físico.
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
