const BABATNGON_CENTER = [11.3960, 124.9100];
const BABATNGON_ZOOM = 12;

const REF_LAT = 11.4207900;
const REF_LON = 124.8433759;
const REF_LABEL = "Babatngon Municipal Hall (Primary Reference)";

const map = L.map("map").setView(BABATNGON_CENTER, BABATNGON_ZOOM);

const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors"
});

const esriSatelliteLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri"
  }
);

osmLayer.addTo(map);

L.control.layers(
  {
    "OpenStreetMap": osmLayer,
    "Esri World Imagery": esriSatelliteLayer
  },
  null,
  { collapsed: false }
).addTo(map);

L.marker([REF_LAT, REF_LON])
  .addTo(map)
  .bindPopup(
    `<div class="popup-card">` +
    `<h3>${REF_LABEL}</h3>` +
    `<p><strong>Feature Type:</strong> Municipal Reference Point</p>` +
    `<p><strong>Risk Level:</strong> Reference</p>` +
    `<p><strong>Coordinates:</strong> ${REF_LAT.toFixed(5)}° N, ${REF_LON.toFixed(5)}° E</p>` +
    `<p><strong>Remarks:</strong> Rizal Avenue, Babatngon, Leyte</p>` +
    `</div>`
  );

let geojsonDataset = null;
let featuresLayer = null;

function getConditionalStyle(props) {
  const type = props.feature_type || "";
  const risk = props.risk_level || "";

  let fillColor = "#64748b";
  let radius = 8;

  if (type === "Evacuation Center") {
    fillColor = "#2563eb";
    radius = 9;
  } else if (risk === "High") {
    fillColor = "#dc2626";
    radius = 10;
  } else if (risk === "Moderate") {
    fillColor = "#f59e0b";
    radius = 9;
  } else if (risk === "Low") {
    fillColor = "#16a34a";
    radius = 8;
  }

  return {
    radius: radius,
    fillColor: fillColor,
    color: "#ffffff",
    weight: 2,
    opacity: 1,
    fillOpacity: 0.9
  };
}

function createPopupHtml(feature) {
  const props = feature.properties || {};
  const coords = (feature.geometry && feature.geometry.coordinates) || [];

  const name = props.name ?? "Unnamed Feature";
  const featureType = props.feature_type ?? "Unspecified";
  const riskLevel = props.risk_level ?? "Unspecified";
  const remarks = props.capacity_or_notes ?? "No remarks available";
  const lon = typeof coords[0] === "number" ? coords[0].toFixed(5) : "N/A";
  const lat = typeof coords[1] === "number" ? coords[1].toFixed(5) : "N/A";

  return (
    `<div class="popup-card">` +
    `<h3>${name}</h3>` +
    `<p><strong>Feature Type:</strong> ${featureType}</p>` +
    `<p><strong>Risk Level:</strong> ${riskLevel}</p>` +
    `<p><strong>Coordinates:</strong> ${lat}° N, ${lon}° E</p>` +
    `<p><strong>Remarks / Capacity:</strong> ${remarks}</p>` +
    `</div>`
  );
}

function drawFilteredFeatures() {
  const selectedType = document.getElementById("type-filter").value;
  const selectedRisk = document.getElementById("risk-filter").value;

  if (featuresLayer) {
    map.removeLayer(featuresLayer);
  }

  if (!geojsonDataset) return;

  featuresLayer = L.geoJSON(geojsonDataset, {
    filter: function (feature) {
      const p = feature.properties || {};
      const okType = selectedType === "ALL" || p.feature_type === selectedType;
      const okRisk = selectedRisk === "ALL" || p.risk_level === selectedRisk;
      return okType && okRisk;
    },
    pointToLayer: function (feature, latlng) {
      return L.circleMarker(latlng, getConditionalStyle(feature.properties || {}));
    },
    onEachFeature: function (feature, layer) {
      const popupHtml = createPopupHtml(feature);
      layer.bindPopup(popupHtml);
      layer.on("click", function () {
        document.getElementById("inspector-box").innerHTML = popupHtml;
      });
    }
  }).addTo(map);
}

fetch("./hazards_babatngon.geojson")
  .then(function (res) {
    if (!res.ok) {
      throw new Error("HTTP " + res.status + " loading hazards_babatngon.geojson");
    }
    return res.json();
  })
  .then(function (data) {
    geojsonDataset = data;
    drawFilteredFeatures();
  })
  .catch(function (err) {
    console.error("Error loading GeoJSON:", err);
    document.getElementById("inspector-box").textContent =
      "Could not load hazards_babatngon.geojson. Confirm the file is in the repository root.";
  });

document.getElementById("type-filter").addEventListener("change", drawFilteredFeatures);
document.getElementById("risk-filter").addEventListener("change", drawFilteredFeatures);
