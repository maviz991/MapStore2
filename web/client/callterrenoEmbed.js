// Arquivo: web/client/callterreno.js

function buscarTerrenoPelaUrl() {
    const params = new URLSearchParams(window.location.search);
    const executar = params.get('executar');
    const idTerreno = params.get('id');

    if (executar !== '1' || !idTerreno) {
        console.log("Parâmetros de busca (executar=1&id=...) não encontrados.");
        return;
    }

    console.log("Buscando terreno com ID:", idTerreno);

    const workspace = "teste_docker";
    const idField = "IDTERRENO_Vetor";
    const layersToCheck = ["vwgeoutm22s", "vwgeoutm23s"];
    const isNumber = !isNaN(idTerreno);
    const cql = isNumber ? `${idField}=${idTerreno}` : `${idField}='${idTerreno}'`;

    function fetchLayer(layerName) {
        // Usa a URL relativa para que o proxy do webpack funcione
        const wfsUrl = `http://localhost:8282/geoserver/${workspace}/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=${workspace}:${layerName}&outputFormat=application/json&CQL_FILTER=${encodeURIComponent(cql)}`;
        return fetch(wfsUrl).then(r => {
            if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) {
                throw new Error("Resposta inválida do GeoServer");
            }
            return r.json();
        });
    }

    function processGeoJSON(geojsonData, layerName) {
        const feature = geojsonData.features[0];
        const vectorLayerId = "highlighted-terreno-layer";

        MapStore2.triggerAction({ type: 'REMOVE_LAYER', id: vectorLayerId });
        MapStore2.triggerAction({
            type: 'ADD_LAYER',
            layer: {
                id: vectorLayerId, name: `Terreno buscado (${layerName})`, title: `Terreno: ${idTerreno}`,
                type: "vector", visibility: true, hideLoading: true, features: geojsonData.features,
                style: { format: "geostyler", body: { name: "highlight-style", rules: [{ name: "highlight", symbolizers: [{ kind: "Fill", color: "#FFAAAA", fillOpacity: 0.1, outlineColor: "#FF0000", outlineWidth: 3 }] }] } }
            }
        });

        const reprojFeature = turf.toWgs84(feature);
        const bbox = turf.bbox(reprojFeature);
        const bufferFactor = 0.9;
        const bufferX = (bbox[2] - bbox[0]) * bufferFactor;
        const bufferY = (bbox[3] - bbox[1]) * bufferFactor;
        const bufferedExtent = [bbox[0] - bufferX, bbox[1] - bufferY, bbox[2] + bufferX, bbox[3] + bufferY];
        
        MapStore2.triggerAction({ type: 'ZOOM_TO_EXTENT', extent: bufferedExtent, crs: "EPSG:4326" });
        console.log("Ações de mapa executadas com sucesso.");
    }

    fetchLayer(layersToCheck[0])
        .then(data => {
            if (data.features?.length > 0) {
                console.log(`Encontrado em ${layersToCheck[0]}`);
                processGeoJSON(data, layersToCheck[0]);
            } else {
                return fetchLayer(layersToCheck[1]).then(data2 => {
                    if (data2.features?.length > 0) {
                        console.log(`Encontrado em ${layersToCheck[1]}`);
                        processGeoJSON(data2, layersToCheck[1]);
                    } else { alert(`Terreno com ID ${idTerreno} não encontrado.`); }
                });
            }
        }).catch(error => { console.error("Erro na busca:", error); });
}