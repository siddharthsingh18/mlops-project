// Vanilla JS only. No library, no build step.
// Every function below does one small job, so it can be explained in a viva.

// Read the API address from the input box, and drop a trailing slash.
function getApiBase() {
  var base = document.getElementById("api-base").value.trim();
  if (base.endsWith("/")) {
    base = base.slice(0, -1);
  }
  return base;
}

// Put plain text into the page element with this id.
function showText(id, text) {
  document.getElementById(id).textContent = text;
}

// Ask the API if it is up, then ask what model it is serving.
// If either call fails, say so. Never invent a healthy status.
async function checkApi() {
  showText("health-text", "Checking…");
  showText("model-text", "");
  try {
    var health = await fetch(getApiBase() + "/health");
    var healthData = await health.json();
    if (!health.ok) {
      showText("health-text", "API is not healthy: " + health.status + " " + healthData.status);
      return;
    }
    showText("health-text", "API healthy. Model loaded: " + healthData.model_loaded);

    var info = await fetch(getApiBase() + "/model-info");
    var infoData = await info.json();
    if (!info.ok) {
      showText("model-text", "Model info failed: " + info.status);
      return;
    }
    showText("model-text", "Model: " + infoData.model_name + " v" + infoData.model_version
      + " (" + infoData.model_type + "), target " + infoData.target_column);
  } catch (err) {
    showText("health-text", "Cannot reach the API at " + getApiBase()
      + ". Start it first (see README). Error: " + err.message);
  }
}

// Build one record for POST /predict.
// Empty numbers are left out, so the backend median imputer handles them.
// Sending 0 instead would wrongly mean "zero sales that day".
function buildRecord() {
  var record = {};
  record.datum = document.getElementById("datum").value;
  var weekday = document.getElementById("weekday").value;
  if (weekday) {
    record["Weekday Name"] = weekday;
  }
  var fields = [
    ["M01AE", "m01ae"],
    ["N02BA", "n02ba"],
    ["N02BE", "n02be"],
    ["N05B", "n05b"],
    ["N05C", "n05c"],
    ["R03", "r03"],
    ["R06", "r06"]
  ];
  for (var i = 0; i < fields.length; i++) {
    var value = document.getElementById(fields[i][1]).value;
    if (value !== "") {
      record[fields[i][0]] = Number(value);
    }
  }
  return record;
}

// Send the form to POST /predict and show only what the API returns.
async function submitPredict(event) {
  event.preventDefault();
  showText("error-text", "");
  showText("result-text", "Predicting…");
  try {
    var response = await fetch(getApiBase() + "/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records: [buildRecord()] })
    });
    var data = await response.json();
    if (!response.ok) {
      showText("result-text", "No prediction.");
      showText("error-text", "API returned " + response.status + ": "
        + JSON.stringify(data.detail || data));
      return;
    }
    showText("result-text", "Predicted M01AB: " + data.predictions[0]
      + "  (n_predictions: " + data.n_predictions + ")");
  } catch (err) {
    showText("result-text", "No prediction.");
    showText("error-text", "Cannot reach the API at " + getApiBase() + ". Error: " + err.message);
  }
}

// Fill the form with the valid example already used in tests/test_api.py.
// This is a test fixture, not a row from any CSV.
function fillExample() {
  document.getElementById("datum").value = "2024-01-02";
  document.getElementById("weekday").value = "Tuesday";
  document.getElementById("m01ae").value = "3.5";
  document.getElementById("n02ba").value = "2.1";
  document.getElementById("n02be").value = "25.0";
  document.getElementById("n05b").value = "7.0";
  document.getElementById("n05c").value = "0.0";
  document.getElementById("r03").value = "4.0";
  document.getElementById("r06").value = "2.0";
  showText("error-text", "");
  showText("result-text", "Example filled. Press Predict M01AB.");
}

document.getElementById("check-button").addEventListener("click", checkApi);
document.getElementById("predict-form").addEventListener("submit", submitPredict);
document.getElementById("example-button").addEventListener("click", fillExample);
