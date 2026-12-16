/* ==========================================================================
   Babatngon, Leyte — Interactive Hazard & Evacuation WebGIS
   Course: Advanced ICT for Geodetic Engineering
   Modules 4–12: Leaflet Initialization, Basemaps, Reference Point, GeoJSON,
                 Conditional Styling, Popups, & Nearest Safe Shelter Tool
   ========================================================================== */

// 1. Initialize Leaflet Map centered on Municipality of Babatngon, Leyte
const map = L.map('map', {
  center: [11.4185, 124.8430],
  zoom: 13
});

// 2. Raster Basemap Tile Layers (Module 5)
const osmStreets = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
});

const esriSatellite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics'
  }
);

// Add default Street basemap
osmStreets.addTo(map);

// 3. Primary Reference Point using Coordinate Variables (Module 6)
const mdrrmoLat = 11.4235;
const mdrrmoLng = 124.8475;
const mdrrmoName = 'Babatngon MDRRMO Command Center';

// Custom Purple Diamond Marker to match the sidebar Map Legend
const mdrrmoDiamondIcon = L.divIcon({
  className: 'mdrrmo-diamond-wrapper',
  html: `<div style="
    width: 18px;
    height: 18px;
    background: #6f42c1;
    border: 2.5px solid #ffffff;
    border-radius: 3px;
    transform: rotate(45deg);
    box-shadow: 0 2px 6px rgba(0,0,0,0.45);
  "></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12]
});

const mdrrmoMarker = L.marker([mdrrmoLat, mdrrmoLng], { icon: mdrrmoDiamondIcon }).addTo(map);
mdrrmoMarker.bindPopup(`
  <div class="popup-card">
    <span class="popup-badge" style="background:#6f42c1;color:#fff;">COMMAND CENTER</span>
    <h3 class="popup-title">${mdrrmoName}</h3>
    <p><strong>Role:</strong> Municipal Hall Primary Reference Point</p>
    <p><strong>Function:</strong> Emergency Dispatch, Monitoring &amp; Relief Coordination</p>
    <p class="popup-coords">Lat: ${mdrrmoLat.toFixed(4)}&deg; N | Lng: ${mdrrmoLng.toFixed(4)}&deg; E</p>
  </div>
`);

// 4. Overlay Layer Groups for Category Toggling & Nearest-Shelter Vectors
const floodLayer = L.layerGroup().addTo(map);
const landslideLayer = L.layerGroup().addTo(map);
const evacuationLayer = L.layerGroup().addTo(map);
const routeAnalysisLayer = L.layerGroup().addTo(map); // Holds dashed route + 1.5km radius

// Layer Switcher Control (Top-Right)
const baseMaps = {
  'OpenStreetMap (Streets)': osmStreets,
  'Esri World Imagery (Satellite)': esriSatellite
};

const overlayMaps = {
  'Flood-Prone Zones': floodLayer,
  'Landslide-Prone Areas': landslideLayer,
  'Designated Evacuation Centers': evacuationLayer,
  'Nearest Shelter Route & Radius': routeAnalysisLayer
};

L.control.layers(baseMaps, overlayMaps, { collapsed: false }).addTo(map);

// 5. Conditional Color Helper (Module 11)
function getRiskColor(riskLevel) {
  switch ((riskLevel || '').toLowerCase()) {
    case 'high':
      return '#dc3545'; // Red
    case 'moderate':
      return '#fd7e14'; // Orange
    case 'low':
      return '#198754'; // Green
    case 'safe':
      return '#0d6efd'; // Blue
    default:
      return '#6c757d';
  }
}

// Helper: Find nearest Evacuation Center from any hazard LatLng
function findNearestShelter(hazardLatLng, shelters) {
  if (!shelters.length) return null;
  let nearest = null;
  let minMeters = Infinity;

  shelters.forEach((shelter) => {
    const dist = map.distance(hazardLatLng, shelter.latlng);
    if (dist < minMeters) {
      minMeters = dist;
      nearest = { ...shelter, distanceMeters: dist };
    }
  });

  return nearest;
}

// 6. Fetch and Render External GeoJSON Dataset (Modules 9, 10, 11)
fetch('data/babatngon_hazards.geojson')
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    return response.json();
  })
  .then((geojsonData) => {
    // Summary Counters
    let highCount = 0;
    let moderateCount = 0;
    let lowCount = 0;
    let shelterCount = 0;

    // Collect all Evacuation Centers first so hazards can compute nearest route
    const shelters = [];
    geojsonData.features.forEach((feature) => {
      const props = feature.properties || {};
      const coords = feature.geometry && feature.geometry.coordinates;
      if (!coords || coords.length < 2) return;

      const fType = (props.feature_type || '').toLowerCase();
      const rLevel = (props.risk_level || '').toLowerCase();

      if (fType === 'evacuation center' || rLevel === 'safe') {
        shelters.push({
          name: props.name || 'Evacuation Center',
          notes: props.capacity_or_notes || 'Designated Safe Shelter',
          latlng: L.latLng(coords[1], coords[0])
        });
      }
    });

    // Render all GeoJSON features
    L.geoJSON(geojsonData, {
      pointToLayer: function (feature, latlng) {
        const props = feature.properties || {};
        const color = getRiskColor(props.risk_level);
        const isSafe = (props.risk_level || '').toLowerCase() === 'safe';

        return L.circleMarker(latlng, {
          radius: isSafe ? 9 : 8,
          fillColor: color,
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9
        });
      },

      onEachFeature: function (feature, layer) {
        const props = feature.properties || {};
        const coords = feature.geometry.coordinates; // [longitude, latitude]
        const lat = Number(coords[1]);
        const lng = Number(coords[0]);
        const latlng = L.latLng(lat, lng);

        const name = props.name || 'Unnamed Feature';
        const featureType = props.feature_type || 'Unknown';
        const riskLevel = props.risk_level || 'Unclassified';
        const notes = props.capacity_or_notes || 'No additional remarks';
        const color = getRiskColor(riskLevel);

        // Update Sidebar Summary Counters
        const riskLower = riskLevel.toLowerCase();
        if (riskLower === 'high') highCount++;
        else if (riskLower === 'moderate') moderateCount++;
        else if (riskLower === 'low') lowCount++;
        else if (riskLower === 'safe') shelterCount++;

        // Build Popup HTML (with Nearest Shelter info for Hazard Zones)
        let nearestHtml = '';
        if (riskLower !== 'safe') {
          const nearest = findNearestShelter(latlng, shelters);
          if (nearest) {
            const distKm = (nearest.distanceMeters / 1000).toFixed(2);
            const walkMins = Math.max(1, Math.round(nearest.distanceMeters / 75)); // ~4.5 km/h walk
            nearestHtml = `
              <div style="margin-top:8px;padding:7px 9px;background:#eef5ff;border-left:3px solid #0d6efd;border-radius:4px;font-size:12px;">
                <strong>Nearest Safe Shelter:</strong> ${nearest.name}<br/>
                <strong>Straight-Line Distance:</strong> ${distKm} km (~${walkMins} min walk)
              </div>
            `;
          }
        }

        const popupContent = `
          <div class="popup-card">
            <span class="popup-badge" style="background:${color};color:#fff;">${riskLevel.toUpperCase()}</span>
            <h3 class="popup-title">${name}</h3>
            <p><strong>Feature Type:</strong> ${featureType}</p>
            <p><strong>Risk Classification:</strong> ${riskLevel}</p>
            <p><strong>Details / Capacity:</strong> ${notes}</p>
            ${nearestHtml}
            <p class="popup-coords">Lat: ${lat.toFixed(4)}&deg; N | Lng: ${lng.toFixed(4)}&deg; E</p>
          </div>
        `;

        layer.bindPopup(popupContent);

        // Draw Dashed Route & 1.5km Impact Radius when a Hazard Zone is clicked
        layer.on('click', function () {
          routeAnalysisLayer.clearLayers();
          if (riskLower !== 'safe') {
            const nearest = findNearestShelter(latlng, shelters);
            // 1.5 km Hazard Impact Radius Circle
            L.circle(latlng, {
              radius: 1500,
              color: color,
              weight: 1.5,
              dashArray: '4, 6',
              fillColor: color,
              fillOpacity: 0.08,
              interactive: false
            }).addTo(routeAnalysisLayer);

            // Dashed Evacuation Vector Line to Nearest Safe Shelter
            if (nearest) {
              L.polyline([latlng, nearest.latlng], {
                color: '#0d6efd',
                weight: 3,
                dashArray: '8, 8',
                opacity: 0.9
              }).addTo(routeAnalysisLayer);
            }
          }
        });

        // Route feature into its corresponding Layer Control group
        const typeLower = featureType.toLowerCase();
        if (typeLower === 'flood') {
          layer.addTo(floodLayer);
        } else if (typeLower === 'landslide') {
          layer.addTo(landslideLayer);
        } else {
          layer.addTo(evacuationLayer);
        }
      }
    });

    // Update Sidebar Summary Cards dynamically
    const elHigh = document.getElementById('count-high');
    const elMod = document.getElementById('count-moderate');
    const elLow = document.getElementById('count-low');
    const elSafe = document.getElementById('count-safe');

    if (elHigh) elHigh.textContent = highCount;
    if (elMod) elMod.textContent = moderateCount;
    if (elLow) elLow.textContent = lowCount;
    if (elSafe) elSafe.textContent = shelterCount;
  })
  .catch((error) => {
    console.error('Error loading Babatngon GeoJSON dataset:', error);
  });
