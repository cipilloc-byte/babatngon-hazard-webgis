/* =========================================================
   BABATNGON, LEYTE - HAZARD & EVACUATION WEBGIS
   Modules 4–12: Leaflet Initialization, Basemaps, Reference
   Marker, Fetch GeoJSON, Conditional Styling & Popups
   ========================================================= */

// ---------------------------------------------------------
// MODULE 4: Initialize Leaflet Map centered on Babatngon
// ---------------------------------------------------------
const mapCenter = [11.4185, 124.8430];
const initialZoom = 13;

const map = L.map("map", {
  center: mapCenter,
  zoom: initialZoom,
  zoomControl: true
});

// ---------------------------------------------------------
// MODULE 5: Raster Tile Layers & Basemap Switcher
// ---------------------------------------------------------
const osmStreets = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }
);

const esriSatellite = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
  }
);

// Add default basemap
osmStreets.addTo(map);

// ---------------------------------------------------------
// MODULE 6: Plotting Primary Reference Point with Variables
// ---------------------------------------------------------
const mdrrmoName = "Babatngon Municipal Hall & MDRRMO Command Center";
const mdrrmoLat = 11.4235;
const mdrrmoLng = 124.8475;
const mdrrmoNotes = "24/7 Emergency Operations Center (EOC) & Municipal Dispatch";

const commandCenterMarker = L.marker([mdrrmoLat, mdrrmoLng], {
  title: mdrrmoName
}).addTo(map);

commandCenterMarker.bindPopup(`
  <div class="popup-card">
    <span class="popup-badge" style="background-color:#7c3aed;">Command Center</span>
    <h3>${mdrrmoName}</h3>
    <p class="popup-meta"><strong>Role:</strong> Primary Municipal Reference Point</p>
    <p class="popup-meta"><strong>Remarks:</strong> ${mdrrmoNotes}</p>
    <div class="popup-coords">Lat: ${mdrrmoLat.toFixed(4)}° N | Lng: ${mdrrmoLng.toFixed(4)}° E</div>
  </div>
`);

// ---------------------------------------------------------
// MODULE 11: Conditional Styling Logic (Risk & Feature Type)
// ---------------------------------------------------------
function getFeatureStyle(feature) {
  const props = feature.properties || {};
  const featureType = props.feature_type || "Unknown";
  const riskLevel = props.risk_level || "Low";

  // Distinct styling for Evacuation Centers
  if (featureType === "Evacuation Center" || riskLevel === "Safe") {
    return {
      radius: 9,
      fillColor: "#2563eb", // Royal Blue
      color: "#ffffff",
      weight: 2.5,
      opacity: 1,
      fillOpacity: 0.92
    };
  }

  // Conditional color assignment for Flood and Landslide risk levels
  let fillColor = "#16a34a"; // Default Low Risk (Green)

  switch (riskLevel.toLowerCase()) {
    case "high":
      fillColor = "#dc2626"; // Red
      break;
    case "moderate":
      fillColor = "#f59e0b"; // Amber / Orange
      break;
    case "low":
      fillColor = "#16a34a"; // Green
      break;
    default:
      fillColor = "#64748b";
  }

  return {
    radius: riskLevel.toLowerCase() === "high" ? 10 : 8,
    fillColor: fillColor,
    color: "#1e293b",
    weight: 1.8,
    opacity: 1,
    fillOpacity: 0.85
  };
}

// Helper for popup badge CSS class
function getBadgeClass(riskLevel) {
  switch ((riskLevel || "").toLowerCase()) {
    case "high":
      return "badge-high";
    case "moderate":
      return "badge-moderate";
    case "low":
      return "badge-low";
    case "safe":
      return "badge-safe";
    default:
      return "badge-low";
  }
}

// ---------------------------------------------------------
// MODULE 10: Interactive Popups & Safe Data Extraction
// ---------------------------------------------------------
function bindFeaturePopup(feature, layer) {
  const props = feature.properties || {};
  const coords = (feature.geometry && feature.geometry.coordinates) || [0, 0];

  // Safe fallbacks prevent "undefined" values in popups
  const name = props.name || "Unnamed Location";
  const featureType = props.feature_type || "Unspecified Hazard";
  const riskLevel = props.risk_level || "Unclassified";
  const notes = props.capacity_or_notes || "No additional remarks recorded.";
  const lng = Number(coords[0]).toFixed(4);
  const lat = Number(coords[1]).toFixed(4);
  const badgeClass = getBadgeClass(riskLevel);

  const popupHTML = `
    <div class="popup-card">
      <span class="popup-badge ${badgeClass}">${riskLevel}</span>
      <h3>${name}</h3>
      <p class="popup-meta"><strong>Feature Type:</strong> ${featureType}</p>
      <p class="popup-meta"><strong>Risk Classification:</strong> ${riskLevel}</p>
      <p class="popup-meta"><strong>Details / Capacity:</strong> ${notes}</p>
      <div class="popup-coords">Lat: ${lat}° N | Lng: ${lng}° E</div>
    </div>
  `;

  layer.bindPopup(popupHTML);
}

// Create separate overlay groups for layer control toggling
const floodLayerGroup = L.layerGroup().addTo(map);
const landslideLayerGroup = L.layerGroup().addTo(map);
const evacuationLayerGroup = L.layerGroup().addTo(map);

// ---------------------------------------------------------
// MODULE 9: Dynamically Fetch & Render External GeoJSON
// ---------------------------------------------------------
fetch("data/babatngon_hazards.geojson")
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP error while loading GeoJSON: ${response.status}`);
    }
    return response.json();
  })
  .then((geojsonData) => {
    let highCount = 0;
    let modCount = 0;
    let lowCount = 0;
    let safeCount = 0;

    L.geoJSON(geojsonData, {
      pointToLayer: function (feature, latlng) {
        return L.circleMarker(latlng, getFeatureStyle(feature));
      },
      onEachFeature: function (feature, layer) {
        bindFeaturePopup(feature, layer);

        const props = feature.properties || {};
        const type = props.feature_type || "";
        const risk = (props.risk_level || "").toLowerCase();

        // Update sidebar counters
        if (risk === "high") highCount++;
        else if (risk === "moderate") modCount++;
        else if (risk === "low") lowCount++;
        else if (risk === "safe" || type === "Evacuation Center") safeCount++;

        // Route feature to its respective thematic layer group
        if (type === "Flood") {
          layer.addTo(floodLayerGroup);
        } else if (type === "Landslide") {
          layer.addTo(landslideLayerGroup);
        } else if (type === "Evacuation Center") {
          layer.addTo(evacuationLayerGroup);
        } else {
          layer.addTo(map);
        }
      }
    });

    // Populate Sidebar Statistics
    document.getElementById("count-high").textContent = highCount;
    document.getElementById("count-mod").textContent = modCount;
    document.getElementById("count-low").textContent = lowCount;
    document.getElementById("count-safe").textContent = safeCount;
  })
  .catch((error) => {
    console.error("Failed to load Babatngon GeoJSON dataset:", error);
  });

// ---------------------------------------------------------
// LAYER CONTROL (Basemaps + Thematic Overlays)
// ---------------------------------------------------------
const baseMaps = {
  "OpenStreetMap (Streets)": osmStreets,
  "Esri World Imagery (Satellite)": esriSatellite
};

const overlayMaps = {
  "Flood-Prone Zones": floodLayerGroup,
  "Landslide-Prone Areas": landslideLayerGroup,
  "Designated Evacuation Centers": evacuationLayerGroup
};

L.control.layers(baseMaps, overlayMaps, { collapsed: false }).addTo(map);
L.control.scale({ imperial: false, metric: true }).addTo(map);