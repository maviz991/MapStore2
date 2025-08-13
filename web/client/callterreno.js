function buscarTerrenoNoMapa(idTerreno) {
    if (!idTerreno) {
        alert("Por favor, digite um ID para buscar.");
        return;
    }

    console.log("Buscando terreno com ID:", idTerreno);

    const workspace = "teste_docker";
    const idField = "IDTERRENO_Vetor";
    const layersToCheck = ["vwgeoutm23s", "vwgeoutm22s"];

    const isNumber = !isNaN(idTerreno);
    const cql = isNumber ? `${idField}=${idTerreno}` : `${idField}='${idTerreno}'`;

    function fetchLayer(layerName) {
        const wfsUrl = `http://localhost:8282/geoserver/${workspace}/wfs` +
            `?service=WFS&version=1.0.0&request=GetFeature` +
            `&typeName=${workspace}:${layerName}` +
            `&outputFormat=application/json` +
            `&CQL_FILTER=${encodeURIComponent(cql)}`;

        return fetch(wfsUrl)
            .then(r => {
                if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) {
                    throw new Error("Resposta inválida do GeoServer");
                }
                return r.json();
            });
    }

    function processGeoJSON(geojsonData, layerName) {
        const feature = geojsonData.features[0];
        const vectorLayerId = "highlighted-terreno-layer";

        // Remove camada anterior
        if (MapStore2?.triggerAction) {
            MapStore2.triggerAction({
                type: 'REMOVE_LAYER',
                id: vectorLayerId
            });
        }

        // Adiciona camada
        if (MapStore2?.triggerAction) {
            MapStore2.triggerAction({
                type: 'ADD_LAYER',
                layer: {
                    id: vectorLayerId,
                    name: `Terreno buscado (${layerName})`,
                    title: `Terreno: ${idTerreno}`,
                    type: "vector",
                    visibility: true,
                    hideLoading: true,
                    features: geojsonData.features,
                    style: {
                        format: "geostyler",
                        body: {
                            name: "highlight-style",
                            rules: [{
                                name: "highlight",
                                symbolizers: [{
                                    kind: "Fill",
                                    color: "#FFAAAA",
                                    fillOpacity: 0.1,
                                    outlineColor: "#FF0000",
                                    outlineWidth: 3
                                }]
                            }]
                        }
                    }
                }
            });
        }

        // Detecta CRS
        let extentCRS = "EPSG:4326";
        if (geojsonData.crs?.properties?.name) {
            const code = geojsonData.crs.properties.name.split(":").pop();
            extentCRS = "EPSG:" + code;
        }

        // Reprojeta se necessário
        let reprojFeature = feature;
        if (extentCRS !== "EPSG:4326") {
            reprojFeature = turf.toWgs84(feature);
            extentCRS = "EPSG:4326";
        }

        // Calcula bbox com margem
        const bbox = turf.bbox(reprojFeature);
        const bufferFactor = 0.9;
        const bufferX = (bbox[2] - bbox[0]) * bufferFactor;
        const bufferY = (bbox[3] - bbox[1]) * bufferFactor;
        const bufferedExtent = [
            bbox[0] - bufferX,
            bbox[1] - bufferY,
            bbox[2] + bufferX,
            bbox[3] + bufferY
        ];

        // Dá zoom
        if (MapStore2?.triggerAction) {
            MapStore2.triggerAction({
                type: 'ZOOM_TO_EXTENT',
                extent: bufferedExtent,
                crs: extentCRS
            });
        }
    }

    // Tenta nas duas camadas
    fetchLayer(layersToCheck[0])
        .then(data => {
            if (data.features?.length > 0) {
                console.log(`Encontrado em ${layersToCheck[0]}`);
                processGeoJSON(data, layersToCheck[0]);
            } else {
                console.log(`Não encontrado em ${layersToCheck[0]}, tentando ${layersToCheck[1]}...`);
                return fetchLayer(layersToCheck[1]).then(data2 => {
                    if (data2.features?.length > 0) {
                        console.log(`Encontrado em ${layersToCheck[1]}`);
                        processGeoJSON(data2, layersToCheck[1]);
                    } else {
                        alert(`Terreno com ID ${idTerreno} não encontrado nas duas camadas.`);
                    }
                });
            }
        })
        .catch(error => {
            console.error("Erro na busca:", error);
            alert("Erro ao localizar o terreno no mapa.");
        });
}
