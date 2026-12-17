// =========================================================================
// Babatngon, Leyte — Interactive Hazard & Evacuation WebGIS
// Course: Advanced ICT for Geodetic Engineering
// =========================================================================

// Module 6: Primary Reference Point (Babatngon Municipal Hall / MDRRMO)
const mdrrmoLat = 11.4229;
const mdrrmoLng = 124.8448;

// Module 4: Initialize Leaflet Map centered on Babatngon, Leyte
const map = L.map('map').setView([mdrrmoLat, mdrrmoLng], 13);

// Module 5: Raster Tile Layers & Basemap Switcher
const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const satelliteLayer = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics'
  }
);

// Layer Groups for Toggling Features
const floodLayer = L.layerGroup().addTo(map);
const landslideLayer = L.layerGroup().addTo(map);
const evacuationLayer = L.layerGroup().addTo(map);
const routeAndRadiusGroup = L.layerGroup().addTo(map);

let impactRadiusCircle = null;
let evacuationRouteLayer = null;

// Add Layer Control Switcher
const baseMaps = {
  'OpenStreetMap (Streets)': osmLayer,
  'Esri World Imagery (Satellite)': satelliteLayer
};

const overlayMaps = {
  'Flood-Prone Zones': floodLayer,
  'Landslide-Prone Areas': landslideLayer,
  'Designated Evacuation Centers': evacuationLayer,
  'Nearest Shelter Route & Radius': routeAndRadiusGroup
};

L.control.layers(baseMaps, overlayMaps, { collapsed: false }).addTo(map);

// Custom Purple Diamond Icon for MDRRMO Command Center
const mdrrmoDiamondIcon = L.divIcon({
  className: 'mdrrmo-diamond-wrapper',
  html: '<div style="width:16px;height:16px;background:#6f42c1;border:2px solid #ffffff;box-shadow:0 0 4px rgba(0,0,0,0.5);transform:rotate(45deg);margin:3px;"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -10]
});

// Plot Primary Reference Point
L.marker([mdrrmoLat, mdrrmoLng], { icon: mdrrmoDiamondIcon })
  .addTo(map)
  .bindPopup(`
    <div class="popup-card">
      <span class="popup-badge" style="background:#6f42c1;color:#fff;">COMMAND CENTER</span>
      <h3 class="popup-title">Babatngon MDRRMO Command Center</h3>
      <p><strong>Role:</strong> Municipal Hall Primary Reference Point</p>
      <p><strong>Municipality:</strong> Babatngon, Leyte</p>
      <p class="popup-coords">Lat: ${mdrrmoLat.toFixed(4)}&deg; N | Lng: ${mdrrmoLng.toFixed(4)}&deg; E</p>
    </div>
  `);

// Helper: Calculate straight-line distance in km (Haversine formula)
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Helper: Fetch and draw the real road route via OSRM (free, no API key)
async function drawRoadRoute(startLat, startLng, endLat, endLng, popupMarker, basePopupHtml) {
  if (evacuationRouteLayer) {
    routeAndRadiusGroup.removeLayer(evacuationRouteLayer);
  }

  // OSRM expects [longitude, latitude] order
  const url = `https://router.project-osrm.org/route/v1/foot/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const roadDistKm = (route.distance / 1000).toFixed(2);
      const walkMins = Math.round(route.duration / 60);

      evacuationRouteLayer = L.geoJSON(route.geometry, {
        style: {
          color: '#0d6efd',
          weight: 4,
          opacity: 0.85,
          dashArray: '8, 6'
        }
      }).addTo(routeAndRadiusGroup);

      const updatedPopup = basePopupHtml.replace(
        /Straight-Line Distance:.*?<\/p>/,
        `Road Distance: <strong>${roadDistKm} km</strong> (~${walkMins} min walk)</p>`
      );
      popupMarker.setPopupContent(updatedPopup);
      return;
    }
  } catch (err) {
    console.warn('OSRM routing unavailable, falling back to straight-line vector:', err);
  }

  // Fallback: straight dashed line if OSRM is unreachable
  evacuationRouteLayer = L.polyline(
    [[startLat, startLng], [endLat, endLng]],
    { color: '#0d6efd', weight: 3, dashArray: '8, 8', opacity: 0.8 }
  ).addTo(routeAndRadiusGroup);
}

// Module 11: Conditional Styling Helper
function getFeatureColor(riskLevel, featureType) {
  const type = (featureType || '').toLowerCase();
  const risk = (riskLevel || '').toLowerCase();

  if (type.includes('evacuation') || risk === 'safe') return '#0d6efd'; // Blue
  if (risk === 'high') return '#dc3545';     // Red
  if (risk === 'moderate') return '#fd7e14'; // Orange
  if (risk === 'low') return '#198754';      // Green
  return '#6c757d';
}

// Module 9: Dynamically Load GeoJSON Dataset
fetch('data/babatngon_hazards.geojson')
  .then((response) => {
    if (!response.ok) throw new Error('Failed to load GeoJSON dataset');
    return response.json();
  })
  .then((geojsonData) => {
    let countHigh = 0;
    let countModerate = 0;
    let countLow = 0;
    let countSafe = 0;

    // Collect all evacuation centers first for nearest-shelter routing
    const evacuationCenters = [];
    geojsonData.features.forEach((f) => {
      const props = f.properties || {};
      const type = (props.feature_type || '').toLowerCase();
      const risk = (props.risk_level || '').toLowerCase();
      if (type.includes('evacuation') || risk === 'safe') {
        const [lng, lat] = f.geometry.coordinates;
        evacuationCenters.push({
          name: props.name || 'Evacuation Center',
          lat,
          lng,
          notes: props.capacity_or_notes || 'Designated safe shelter'
        });
      }
    });

    // Plot GeoJSON Features
    L.geoJSON(geojsonData, {
      pointToLayer: (feature, latlng) => {
        const props = feature.properties || {};
        const color = getFeatureColor(props.risk_level, props.feature_type);
        const type = (props.feature_type || '').toLowerCase();
        const isSafe = type.includes('evacuation') || (props.risk_level || '').toLowerCase() === 'safe';

        return L.circleMarker(latlng, {
          radius: isSafe ? 8 : 7,
          fillColor: color,
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.92
        });
      },
      onEachFeature: (feature, layer) => {
        const props = feature.properties || {};
        const [lng, lat] = feature.geometry.coordinates;
        const name = props.name || 'Unnamed Location';
        const featureType = props.feature_type || 'Unknown';
        const riskLevel = props.risk_level || 'Unknown';
        const notes = props.capacity_or_notes || 'No additional notes';
        const color = getFeatureColor(riskLevel, featureType);

        const typeLower = featureType.toLowerCase();
        const riskLower = riskLevel.toLowerCase();
        const isSafe = typeLower.includes('evacuation') || riskLower === 'safe';

        // Update Summary Counts
        if (isSafe) countSafe++;
        else if (riskLower === 'high') countHigh++;
        else if (riskLower === 'moderate') countModerate++;
        else if (riskLower === 'low') countLow++;

        // Add to the appropriate layer group
        if (isSafe) {
          evacuationLayer.addLayer(layer);
        } else if (typeLower.includes('landslide')) {
          landslideLayer.addLayer(layer);
        } else {
          floodLayer.addLayer(layer);
        }

        // Find Nearest Safe Shelter for Hazard Zones
        let nearestShelter = null;
        let minDistance = Infinity;
        if (!isSafe && evacuationCenters.length > 0) {
          evacuationCenters.forEach((shelter) => {
            const dist = calculateDistanceKm(lat, lng, shelter.lat, shelter.lng);
            if (dist < minDistance) {
              minDistance = dist;
              nearestShelter = shelter;
            }
          });
        }

        // Build Popup HTML (Module 10)
        let shelterHtml = '';
        if (!isSafe && nearestShelter) {
          const walkMins = Math.round((minDistance / 4.5) * 60);
          shelterHtml = `
            <p style="margin-top:6px;padding-top:5px;border-top:1px solid #e2e8f0;">
              <strong>Nearest Safe Shelter:</strong> ${nearestShelter.name}
            </p>
            <p>Straight-Line Distance: <strong>${minDistance.toFixed(2)} km</strong> (~${walkMins} min walk)</p>
          `;
        }

        const popupContent = `
          <div class="popup-card">
            <span class="popup-badge" style="background:${color};color:#fff;">${riskLevel.toUpperCase()}</span>
            <h3 class="popup-title">${name}</h3>
            <p><strong>Feature Type:</strong> ${featureType}</p>
            <p><strong>Risk Classification:</strong> ${riskLevel}</p>
            <p><strong>Details / Capacity:</strong> ${notes}</p>
            ${shelterHtml}
            <p class="popup-coords">Lat: ${lat.toFixed(4)}&deg; N | Lng: ${lng.toFixed(4)}&deg; E</p>
          </div>
        `;

        layer.bindPopup(popupContent);

        // On click: draw 1.5 km impact buffer + real OSRM road route
        if (!isSafe && nearestShelter) {
          layer.on('click', () => {
            if (impactRadiusCircle) {
              routeAndRadiusGroup.removeLayer(impactRadiusCircle);
            }
            impactRadiusCircle = L.circle([lat, lng], {
              radius: 1500,
              color: '#dc3545',
              weight: 1.5,
              dashArray: '6, 6',
              fillColor: '#dc3545',
              fillOpacity: 0.1
            }).addTo(routeAndRadiusGroup);

            drawRoadRoute(
              lat,
              lng,
              nearestShelter.lat,
              nearestShelter.lng,
              layer,
              popupContent
            );
          });
        }
      }
    });

    // Update Sidebar Summary Cards
    document.getElementById('count-high').textContent = countHigh;
    document.getElementById('count-moderate').textContent = countModerate;
    document.getElementById('count-low').textContent = countLow;
    document.getElementById('count-safe').textContent = countSafe;
  })
  .catch((error) => console.error('Error loading Babatngon hazard data:', error));
