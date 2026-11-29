// Vanilla JS only. No library, no build step.
// Every function below does one small job, so it can be explained in a viva.
// All calls use relative paths ("/health", "/predict"), so the page and the
// API share one origin at http://localhost:8000/ui/ and need no CORS.

// The prediction form, copied field for field from PharmacyRecord in
// app/main.py. This list MUST match app/main.py: if a field is added,
// removed, or renamed there, change it here too, or the form and the
// API will disagree. "type" is the HTML input type, "min" is the
// schema's ge=0.0, "required" is the schema's required field.
var FIELDS = [
  { key: "datum", label: "Date (datum, required)", type: "date", required: true },
  { key: "Weekday Name", label: "Weekday Name", type: "select", required: false,
    options: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] },
  { key: "M01AE", label: "M01AE", type: "number", min: 0, required: false },
  { key: "N02BA", label: "N02BA", type: "number", min: 0, required: false },
  { key: "N02BE", label: "N02BE", type: "number", min: 0, required: false },
  { key: "N05B", label: "N05B", type: "number", min: 0, required: false },
  { key: "N05C", label: "N05C", type: "number", min: 0, required: false },
  { key: "R03", label: "R03", type: "number", min: 0, required: false },
  { key: "R06", label: "R06", type: "number", min: 0, required: false }
];

// Clearly synthetic example values for the "Fill example" button: one
// Monday in 2024 and 1.0 for every drug. They are not real sales and not
// a row from any CSV — they only exist so the form can be tried with one
// click. The form itself starts blank.
var EXAMPLE = {
  "datum": "2024-01-01",
  "Weekday Name": "Monday",
  "M01AE": "1.0", "N02BA": "1.0", "N02BE": "1.0",
  "N05B": "1.0", "N05C": "1.0", "R03": "1.0", "R06": "1.0"
};

// Turn a schema key into an element id, e.g. "Weekday Name" -> "field-weekday-name".
function fieldId(key) {
  return "field-" + key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Put plain text into the page element with this id.
function showText(id, text) {
  document.getElementById(id).textContent = text;
}

// Build the form from FIELDS: one label and one input (or select) per field.
// Number inputs get min="0" from the schema's ge=0.0.
function buildForm() {
  var container = document.getElementById("form-fields");
  for (var i = 0; i < FIELDS.length; i++) {
    var field = FIELDS[i];
    var label = document.createElement("label");
    label.htmlFor = fieldId(field.key);
    label.textContent = field.label;
    container.appendChild(label);

    var input;
    if (field.type === "select") {
      input = document.createElement("select");
      var blank = document.createElement("option");
      blank.value = "";
      blank.textContent = "— leave blank —";
      input.appendChild(blank);
      for (var j = 0; j < field.options.length; j++) {
        var option = document.createElement("option");
        option.textContent = field.options[j];
        input.appendChild(option);
      }
    } else {
      input = document.createElement("input");
      input.type = field.type;
      if (field.type === "number") {
        input.min = String(field.min);
        input.step = "any";
        input.placeholder = "leave blank if unknown";
      }
    }
    input.id = fieldId(field.key);
    if (field.required) {
      input.required = true;
    }
    container.appendChild(input);
  }
}

// Remove every child of an element, without innerHTML.
// innerHTML is never used in this file: anything from the server or
// the user is only ever put on the page with textContent.
function clearChildren(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

// Show the error box with one message and, for 422, one line per bad field.
function showError(text, items) {
  showText("error-text", text);
  var list = document.getElementById("error-list");
  clearChildren(list);
  for (var i = 0; i < (items || []).length; i++) {
    var li = document.createElement("li");
    li.textContent = items[i];
    list.appendChild(li);
  }
  document.getElementById("error-box").hidden = false;
}

// Hide the error box.
function hideError() {
  document.getElementById("error-box").hidden = true;
  showText("error-text", "");
  clearChildren(document.getElementById("error-list"));
}

// Show the exact JSON that was sent and the exact JSON that came back.
function showRaw(request, response) {
  showText("raw-json-text", "Request:\n" + JSON.stringify(request, null, 2)
    + "\n\nResponse:\n" + JSON.stringify(response, null, 2));
}

// Ask the API if it is up, then ask what model it is serving.
// Same origin, so this is a plain fetch, not a cross-origin call.
// If the model is not loaded, Predict is disabled and the reason is shown.
async function checkStatus() {
  var predictButton = document.getElementById("predict-button");
  showText("health-text", "Checking…");
  showText("model-text", "");
  try {
    var health = await fetch("/health");
    var healthData = await health.json();
    if (!health.ok) {
      showText("health-text", "Model not loaded — the API is up, but "
        + "models/model.joblib is missing or failed to load (503). "
        + "Predict is disabled until a model is built and the API is restarted.");
      predictButton.disabled = true;
      return;
    }
    showText("health-text", "API healthy. Model loaded: " + healthData.model_loaded);

    var info = await fetch("/model-info");
    var infoData = await info.json();
    if (!info.ok) {
      showText("model-text", "Model info failed: " + info.status);
      predictButton.disabled = false;
      return;
    }
    showText("model-text", "Model: " + infoData.model_name + " v" + infoData.model_version
      + " (" + infoData.model_type + "), target " + infoData.target_column
      + ", trained at " + infoData.trained_at);
    predictButton.disabled = false;
  } catch (err) {
    showText("health-text", "Cannot reach the API. This page was loaded "
      + "from the same server, so the API may have stopped — restart it with: "
      + "uvicorn app.main:app --reload. Error: " + err.message);
    predictButton.disabled = true;
  }
}

// Build one record for POST /predict.
// Empty optional fields become null, never 0. The model's median imputer
// fills nulls (src/train.py, SimpleImputer strategy="median"), and
// tests/test_api.py sends N02BA: null and expects 200.
function buildRecord() {
  var record = {};
  for (var i = 0; i < FIELDS.length; i++) {
    var field = FIELDS[i];
    var value = document.getElementById(fieldId(field.key)).value;
    if (field.type === "number") {
      record[field.key] = (value === "") ? null : Number(value);
    } else if (value === "") {
      record[field.key] = null;
    } else {
      record[field.key] = value;
    }
  }
  return record;
}

// Send the form to POST /predict and show only what the API returns.
// While the request is in flight the button is disabled and reads
// "Predicting…" so the same prediction cannot be sent twice.
async function submitPredict(event) {
  event.preventDefault();
  hideError();
  var record = buildRecord();
  if (!record.datum) {
    showText("result-text", "No prediction.");
    showError("datum: a date is required. Pick a date, then press Predict M01AB.");
    return;
  }
  var predictButton = document.getElementById("predict-button");
  var buttonLabel = predictButton.textContent;
  predictButton.disabled = true;
  predictButton.textContent = "Predicting…";
  var payload = { records: [record] };
  showText("result-text", "Predicting…");
  showRaw(payload, "Waiting for the API…");
  var modelDown = false;
  try {
    var response, data;
    try {
      response = await fetch("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      try {
        data = await response.json();
      } catch (err) {
        data = {};
      }
    } catch (err) {
      showText("result-text", "No prediction.");
      showError("Cannot reach the API. The page was loaded from the same "
        + "server, so the API may have stopped — restart it with: "
        + "uvicorn app.main:app --reload. Error: " + err.message);
      showRaw(payload, { error: err.message });
      return;
    }
    showRaw(payload, data);
    if (!response.ok) {
      showText("result-text", "No prediction.");
      if (response.status === 422) {
        // The API returns errors[] with loc like ["body", "records", 0, "M01AE"].
        // The last part of loc is the field name the user can fix.
        var items = [];
        var errors = data.errors || [];
        for (var i = 0; i < errors.length; i++) {
          var loc = errors[i].loc || [];
          var fieldName = loc.length ? String(loc[loc.length - 1]) : "record";
          items.push(fieldName + ": " + errors[i].msg);
        }
        showError("The API rejected these fields (422). Fix them and try again.", items);
      } else if (response.status === 503) {
        showError("Model not loaded (503): " + (data.detail || "models/model.joblib is missing or failed to load."));
        modelDown = true;
      } else {
        showError("API returned " + response.status + ": " + (data.detail || JSON.stringify(data)));
      }
      return;
    }
    showText("result-text", "Predicted M01AB: " + data.predictions[0]
      + "  (n_predictions: " + data.n_predictions
      + ", target: " + data.target_column + ")");
  } finally {
    // Re-enable the button, unless the model is down — then it stays
    // disabled until a model is built and the API is restarted.
    predictButton.disabled = modelDown;
    predictButton.textContent = buttonLabel;
  }
}

// Fill the form with the clearly synthetic EXAMPLE values above.
function fillExample() {
  for (var i = 0; i < FIELDS.length; i++) {
    var key = FIELDS[i].key;
    document.getElementById(fieldId(key)).value = EXAMPLE[key] || "";
  }
  hideError();
  showText("result-text", "Example filled. Press Predict M01AB.");
}

buildForm();
checkStatus();
document.getElementById("check-button").addEventListener("click", checkStatus);
document.getElementById("predict-form").addEventListener("submit", submitPredict);
document.getElementById("example-button").addEventListener("click", fillExample);
