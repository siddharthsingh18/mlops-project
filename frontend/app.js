// Plain JavaScript only. The API and page share one origin.
var FIELDS = [
  { key: "datum", label: "Date (required)", type: "date", required: true },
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

// Synthetic demo input only; this is not copied from a project data row.
var EXAMPLE = {
  "datum": "2024-01-01",
  "Weekday Name": "Monday",
  "M01AE": "1.0", "N02BA": "1.0", "N02BE": "1.0",
  "N05B": "1.0", "N05C": "1.0", "R03": "1.0", "R06": "1.0"
};
var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
var REQUEST_TIMEOUT_MS = 12000;
var modelInfo = null;
var apiReady = false;

function fieldId(key) {
  return "field-" + key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function showText(id, text) {
  document.getElementById(id).textContent = text;
}

function clearChildren(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function focusElement(element) {
  element.focus();
}

function setApiBanner(visible, text) {
  var banner = document.getElementById("api-banner");
  banner.hidden = !visible;
  showText("api-banner-text", text || "The API is unavailable.");
}

function fieldErrorItems(data) {
  var items = [];
  var errors = data && Array.isArray(data.errors) ? data.errors : [];
  for (var i = 0; i < errors.length; i++) {
    var loc = Array.isArray(errors[i].loc) ? errors[i].loc : [];
    var name = loc.length ? String(loc[loc.length - 1]) : "record";
    items.push(name + ": " + String(errors[i].msg || "Invalid value."));
  }
  return items;
}

async function requestJson(url, options, retry) {
  var attempts = retry === false ? 1 : 2;
  for (var attempt = 0; attempt < attempts; attempt++) {
    var controller = new AbortController();
    var timedOut = false;
    var timer = setTimeout(function () {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);
    try {
      var requestOptions = Object.assign({}, options || {}, { signal: controller.signal });
      var response = await fetch(url, requestOptions);
      var data;
      try {
        data = await response.json();
      } catch (parseError) {
        var invalidJson = new Error("The server returned unreadable JSON (HTTP " + response.status + ").");
        invalidJson.status = response.status;
        throw invalidJson;
      }
      if (!response.ok) {
        var serverError = new Error(
          (data && data.detail) ? String(data.detail) : "The server returned HTTP " + response.status + "."
        );
        serverError.status = response.status;
        serverError.data = data;
        if (response.status >= 500 && response.status !== 503 && attempt + 1 < attempts) {
          continue;
        }
        throw serverError;
      }
      return data;
    } catch (error) {
      if (error.status) {
        throw error;
      }
      if (attempt + 1 < attempts) {
        continue;
      }
      if (timedOut || error.name === "AbortError") {
        throw new Error("The request timed out after " + (REQUEST_TIMEOUT_MS / 1000) + " seconds. Please retry.");
      }
      throw new Error("Cannot reach the API: " + error.message);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("The request did not complete. Please retry.");
}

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
        option.value = field.options[j];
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

function showError(text, items) {
  showText("error-text", text);
  var list = document.getElementById("error-list");
  clearChildren(list);
  for (var i = 0; i < (items || []).length; i++) {
    var li = document.createElement("li");
    li.textContent = items[i];
    list.appendChild(li);
  }
  var box = document.getElementById("error-box");
  box.hidden = false;
  focusElement(box);
}

function hideError() {
  var box = document.getElementById("error-box");
  box.hidden = true;
  showText("error-text", "");
  clearChildren(document.getElementById("error-list"));
}

function showRaw(request, response) {
  showText("raw-json-text", "Request:\n" + JSON.stringify(request, null, 2)
    + "\n\nResponse:\n" + JSON.stringify(response, null, 2));
}

function setActionsEnabled(enabled) {
  document.getElementById("predict-button").disabled = !enabled;
  document.getElementById("forecast-button").disabled = !enabled;
  var batchBtn = document.getElementById("batch-submit-button");
  if (batchBtn) {
    batchBtn.disabled = !enabled;
  }
}

async function checkStatus() {
  var button = document.getElementById("check-button");
  button.disabled = true;
  showText("health-text", "Checking API and model…");
  showText("model-text", "");
  try {
    var health = await requestJson("/health");
    if (!health.model_loaded) {
      throw new Error("The API is up, but the model is not loaded.");
    }
    modelInfo = await requestJson("/model-info");
    apiReady = true;
    setActionsEnabled(true);
    setApiBanner(false);
    showText("health-text", "API healthy. Model loaded.");
    showText("model-text", "Model: " + modelInfo.model_name + " v" + modelInfo.model_version
      + " (" + modelInfo.model_type + "), target " + modelInfo.target_column
      + ", trained at " + modelInfo.trained_at);
    showText("forecast-model-version", "Forecast uses model version " + modelInfo.model_version
      + " (" + modelInfo.model_name + "). Predictions are not observed sales.");
    showText("summary-model", "Model: " + modelInfo.model_name + " v" + modelInfo.model_version
      + " (" + modelInfo.model_type + "), target " + modelInfo.target_column
      + ", trained at " + modelInfo.trained_at);
  } catch (error) {
    apiReady = false;
    modelInfo = null;
    setActionsEnabled(false);
    if (error.status === 503 || error.message.indexOf("model is not loaded") !== -1) {
      showText("health-text", "The API is up, but the model is not available (503).");
      showText("model-text", "Build or restore models/model.joblib, then retry.");
      setApiBanner(false);
    } else {
      showText("health-text", "API unavailable: " + error.message);
      showText("model-text", "Predictions are disabled until the API is reachable.");
      setApiBanner(true, "The API is unavailable. Check the server and retry.");
    }
    showText("forecast-model-version", "Model version: not available");
    showText("summary-model", "Model information is not available.");
  } finally {
    button.disabled = false;
  }
}

function buildRecord() {
  var record = {};
  for (var i = 0; i < FIELDS.length; i++) {
    var field = FIELDS[i];
    var value = document.getElementById(fieldId(field.key)).value;
    if (field.type === "number") {
      record[field.key] = (value === "") ? null : Number(value);
    } else {
      record[field.key] = (value === "") ? null : value;
    }
  }
  return record;
}

function showApiRequestError(error, prefix) {
  if (error.status === 503) {
    apiReady = false;
    setActionsEnabled(false);
    showText("health-text", "Model unavailable (503).");
    setApiBanner(false);
  } else if (!error.status) {
    setApiBanner(true, "The API could not complete the request. Retry when the server is reachable.");
  }
  showError(prefix + ": " + error.message, fieldErrorItems(error.data));
}

async function submitPredict(event) {
  event.preventDefault();
  hideError();
  var record = buildRecord();
  if (!record.datum) {
    showText("result-text", "No prediction.");
    showError("A date is required. Choose a date, then try again.", []);
    return;
  }
  var button = document.getElementById("predict-button");
  var label = button.textContent;
  button.disabled = true;
  button.textContent = "Predicting…";
  var payload = { records: [record] };
  showText("result-text", "Loading model prediction…");
  showRaw(payload, "Waiting for the API…");
  try {
    var data = await requestJson("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!Array.isArray(data.predictions) || data.predictions.length !== 1) {
      throw new Error("The API response did not contain exactly one prediction.");
    }
    showRaw(payload, data);
    showText("result-text", "Model prediction for " + modelInfo.target_column + ": " + data.predictions[0]
      + " (model version " + modelInfo.model_version + "). This is not an observed sale.");
    focusElement(document.getElementById("result-card"));
  } catch (error) {
    showRaw(payload, error.data || { error: error.message, status: error.status || null });
    showText("result-text", "No prediction returned.");
    showApiRequestError(error, error.status === 422 ? "The API rejected the input" : "Prediction failed");
  } finally {
    button.textContent = label;
    button.disabled = !apiReady;
  }
}

function fillExample() {
  for (var i = 0; i < FIELDS.length; i++) {
    var key = FIELDS[i].key;
    document.getElementById(fieldId(key)).value = EXAMPLE[key] || "";
  }
  hideError();
  showText("result-text", "Synthetic example filled. Press Predict M01AB.");
}

function activateTab(tab, moveFocus) {
  var tabs = document.querySelectorAll('[role="tab"]');
  for (var i = 0; i < tabs.length; i++) {
    var selected = tabs[i] === tab;
    tabs[i].setAttribute("aria-selected", selected ? "true" : "false");
    tabs[i].tabIndex = selected ? 0 : -1;
    document.getElementById(tabs[i].getAttribute("aria-controls")).hidden = !selected;
  }
  if (moveFocus) {
    tab.focus();
  }
}

function initializeTabs() {
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      activateTab(tab, false);
    });
    tab.addEventListener("keydown", function (event) {
      var index = tabs.indexOf(tab);
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        var step = event.key === "ArrowRight" ? 1 : -1;
        activateTab(tabs[(index + step + tabs.length) % tabs.length], true);
      } else if (event.key === "Home") {
        event.preventDefault();
        activateTab(tabs[0], true);
      } else if (event.key === "End") {
        event.preventDefault();
        activateTab(tabs[tabs.length - 1], true);
      }
    });
  });
}

function makeForecastRecords(startValue, days) {
  var parts = startValue.split("-").map(Number);
  var start = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (isNaN(start.getTime())) {
    throw new Error("Enter a valid start date.");
  }
  var records = [];
  for (var i = 0; i < days; i++) {
    var date = new Date(start.getTime());
    date.setUTCDate(date.getUTCDate() + i);
    var year = date.getUTCFullYear();
    var month = String(date.getUTCMonth() + 1).padStart(2, "0");
    var day = String(date.getUTCDate()).padStart(2, "0");
    var isoDate = year + "-" + month + "-" + day;
    // Derive each weekday from its generated date in JavaScript, rather than asking the user.
    var weekday = WEEKDAYS[date.getUTCDay()];
    records.push({
      datum: isoDate,
      "Weekday Name": weekday,
      M01AE: null,
      N02BA: null,
      N02BE: null,
      N05B: null,
      N05C: null,
      R03: null,
      R06: null
    });
  }
  return records;
}

function failedForecastRows(records, message) {
  return records.map(function (record) {
    return { date: record.datum, weekday: record["Weekday Name"], prediction: null, error: message };
  });
}

async function identifyForecastFailures(records, batchError) {
  if (batchError.status === 503) {
    apiReady = false;
    setActionsEnabled(false);
    showText("health-text", "Model unavailable (503).");
    return failedForecastRows(records, batchError.message);
  }
  if (batchError.status !== 422) {
    return failedForecastRows(records, batchError.message);
  }
  showText("forecast-status", "The batch was rejected; checking dates one at a time to identify any failures…");
  var outcomes = [];
  for (var i = 0; i < records.length; i++) {
    try {
      var data = await requestJson("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: [records[i]] })
      }, false);
      if (!Array.isArray(data.predictions) || data.predictions.length !== 1) {
        throw new Error("The API response did not contain one prediction.");
      }
      outcomes.push({
        date: records[i].datum,
        weekday: records[i]["Weekday Name"],
        prediction: data.predictions[0],
        error: ""
      });
    } catch (error) {
      if (error.status === 503) {
        apiReady = false;
        setActionsEnabled(false);
        showText("health-text", "Model unavailable (503).");
      }
      outcomes.push({
        date: records[i].datum,
        weekday: records[i]["Weekday Name"],
        prediction: null,
        error: error.message
      });
    }
  }
  return outcomes;
}

function svgElement(name, attributes, text) {
  var element = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.keys(attributes || {}).forEach(function (key) {
    element.setAttribute(key, attributes[key]);
  });
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function showChartTooltip(row) {
  showText("forecast-tooltip", row.date + " — model prediction: " + Number(row.prediction).toFixed(3));
}

function renderForecastChart(rows) {
  var container = document.getElementById("forecast-chart-container");
  clearChildren(container);
  var goodRows = rows.filter(function (row) { return Number.isFinite(row.prediction); });
  if (!goodRows.length) {
    return;
  }

  var width = 900;
  var height = 400;
  var left = 74;
  var right = 28;
  var top = 32;
  var bottom = 105;
  var values = goodRows.map(function (row) { return row.prediction; });
  var low = Math.min.apply(null, values);
  var high = Math.max.apply(null, values);
  if (low === high) {
    low -= 1;
    high += 1;
  }
  var plotWidth = width - left - right;
  var plotHeight = height - top - bottom;
  var x = function (index) {
    return left + (goodRows.length === 1 ? plotWidth / 2 : index * plotWidth / (goodRows.length - 1));
  };
  var y = function (value) { return top + (high - value) * plotHeight / (high - low); };
  var svg = svgElement("svg", {
    viewBox: "0 0 " + width + " " + height,
    class: "forecast-chart",
    role: "group",
    "aria-label": "Line chart of model predictions by date"
  });
  svg.appendChild(svgElement("title", {}, "Model predictions, not observed sales"));

  for (var tick = 0; tick <= 4; tick++) {
    var value = high - (high - low) * tick / 4;
    var py = y(value);
    svg.appendChild(svgElement("line", {
      x1: left, y1: py, x2: width - right, y2: py, class: "gridline"
    }));
    svg.appendChild(svgElement("text", {
      x: left - 10, y: py + 4, "text-anchor": "end"
    }, value.toFixed(2)));
  }
  svg.appendChild(svgElement("line", {
    x1: left, y1: top, x2: left, y2: height - bottom, class: "axis"
  }));
  svg.appendChild(svgElement("line", {
    x1: left, y1: height - bottom, x2: width - right, y2: height - bottom, class: "axis"
  }));
  svg.appendChild(svgElement("text", {
    x: 18, y: height / 2, transform: "rotate(-90 18 " + (height / 2) + ")"
  }, "Predicted M01AB"));

  var path = goodRows.map(function (row, index) {
    return (index === 0 ? "M " : "L ") + x(index) + " " + y(row.prediction);
  }).join(" ");
  svg.appendChild(svgElement("path", { d: path, class: "series" }));

  goodRows.forEach(function (row, index) {
    var px = x(index);
    var py = y(row.prediction);
    var point = svgElement("circle", {
      cx: px,
      cy: py,
      r: 7,
      class: "point",
      tabindex: "0",
      "aria-describedby": "forecast-tooltip",
      "aria-label": row.date + ", model prediction " + Number(row.prediction).toFixed(3)
    });
    point.appendChild(svgElement("title", {}, row.date + ": " + Number(row.prediction).toFixed(3)));
    point.addEventListener("focus", function () { showChartTooltip(row); });
    point.addEventListener("blur", function () { showText("forecast-tooltip", ""); });
    point.addEventListener("mouseenter", function () { showChartTooltip(row); });
    point.addEventListener("mouseleave", function () {
      if (document.activeElement !== point) {
        showText("forecast-tooltip", "");
      }
    });
    svg.appendChild(point);
    svg.appendChild(svgElement("text", {
      x: px, y: py - 12, "text-anchor": "middle", class: "point-label"
    }, Number(row.prediction).toFixed(2)));
    var dateLabel = row.date.slice(5);
    svg.appendChild(svgElement("text", {
      x: px + 6,
      y: height - bottom + 22,
      transform: "rotate(-38 " + (px + 6) + " " + (height - bottom + 22) + ")",
      "text-anchor": "end"
    }, dateLabel));
  });
  container.appendChild(svg);
}

function renderForecastTable(rows) {
  var container = document.getElementById("forecast-table-container");
  clearChildren(container);
  var table = document.createElement("table");
  var caption = document.createElement("caption");
  caption.textContent = "Model predictions by date (not observed sales)";
  table.appendChild(caption);
  var thead = document.createElement("thead");
  var headerRow = document.createElement("tr");
  ["Date", "Weekday", "Model prediction for M01AB", "Status"].forEach(function (text) {
    var th = document.createElement("th");
    th.scope = "col";
    th.textContent = text;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  var tbody = document.createElement("tbody");
  rows.forEach(function (row) {
    var tr = document.createElement("tr");
    [row.date, row.weekday,
      Number.isFinite(row.prediction) ? row.prediction.toFixed(3) : "—",
      row.error ? "Failed: " + row.error : "Prediction returned"].forEach(function (text) {
      var td = document.createElement("td");
      td.textContent = text;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

async function submitForecast(event) {
  event.preventDefault();
  var start = document.getElementById("forecast-start").value;
  var days = Number(document.getElementById("forecast-days").value);
  var errorBox = document.getElementById("forecast-error");
  errorBox.hidden = true;
  clearChildren(errorBox);
  if (!start || !Number.isInteger(days) || days < 1 || days > 14) {
    errorBox.textContent = "Enter a valid start date and a whole number of days from 1 to 14.";
    errorBox.hidden = false;
    focusElement(errorBox);
    return;
  }

  var button = document.getElementById("forecast-button");
  button.disabled = true;
  button.textContent = "Forecasting…";
  document.getElementById("forecast-skeleton").hidden = false;
  showText("forecast-status", "Requesting model predictions…");
  showText("forecast-tooltip", "");
  try {
    var records = makeForecastRecords(start, days);
    var outcomes;
    try {
      var result = await requestJson("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: records })
      });
      if (!Array.isArray(result.predictions) || result.predictions.length !== records.length) {
        throw new Error("The API response did not return one prediction per requested date.");
      }
      outcomes = records.map(function (record, index) {
        return {
          date: record.datum,
          weekday: record["Weekday Name"],
          prediction: Number(result.predictions[index]),
          error: ""
        };
      });
    } catch (batchError) {
      outcomes = await identifyForecastFailures(records, batchError);
    }
    renderForecastChart(outcomes);
    renderForecastTable(outcomes);
    var failures = outcomes.filter(function (row) { return !Number.isFinite(row.prediction); });
    showText("forecast-status", failures.length
      ? "Forecast completed with " + failures.length + " failed date(s). See the table for each date and error."
      : "Forecast complete. Values are model predictions, not observed sales. Model version "
        + (modelInfo ? modelInfo.model_version : "not available") + ".");
    focusElement(document.getElementById("forecast-status"));
    if (failures.some(function (row) { return row.error.indexOf("Cannot reach") !== -1
      || row.error.indexOf("timed out") !== -1; })) {
      setApiBanner(true, "Some forecast requests could not reach the API. Check the server and retry.");
    }
  } catch (error) {
    errorBox.textContent = "Forecast failed: " + error.message;
    errorBox.hidden = false;
    showText("forecast-status", "No complete forecast returned.");
    focusElement(errorBox);
  } finally {
    document.getElementById("forecast-skeleton").hidden = true;
    button.textContent = "Generate forecast";
    button.disabled = !apiReady;
  }
}

function appendTable(container, captionText, columns, rows) {
  clearChildren(container);
  var table = document.createElement("table");
  var caption = document.createElement("caption");
  caption.textContent = captionText;
  table.appendChild(caption);
  var thead = document.createElement("thead");
  var header = document.createElement("tr");
  columns.forEach(function (column) {
    var th = document.createElement("th");
    th.scope = "col";
    th.textContent = column;
    header.appendChild(th);
  });
  thead.appendChild(header);
  table.appendChild(thead);
  var tbody = document.createElement("tbody");
  rows.forEach(function (values) {
    var tr = document.createElement("tr");
    values.forEach(function (value) {
      var td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

async function loadSummary() {
  var skeleton = document.getElementById("summary-skeleton");
  var content = document.getElementById("summary-content");
  var unavailable = document.getElementById("summary-unavailable");
  skeleton.hidden = false;
  unavailable.hidden = true;
  try {
    var summary = await requestJson("/ui/demo-summary.json");
    if (!summary.metrics || !summary.drift || !summary.drift.features) {
      throw new Error("Summary JSON is missing required fields.");
    }
    var metricRows = [
      ["MAE", summary.metrics.mae],
      ["RMSE", summary.metrics.rmse],
      ["WAPE (%)", summary.metrics.wape]
    ].map(function (item) {
      if (!Number.isFinite(item[1])) {
        throw new Error("A reported metric is not available.");
      }
      return [item[0], item[1].toFixed(4)];
    });
    appendTable(document.getElementById("metrics-list"), "Reported evaluation metrics", ["Metric", "Value"], metricRows);
    showText("drift-verdict", "Drift verdict: " + String(summary.drift.verdict));
    var names = Object.keys(summary.drift.features).sort();
    var driftRows = names.map(function (name) {
      var feature = summary.drift.features[name];
      return [
        name,
        Number.isFinite(feature.psi) ? String(feature.psi) : "Not available",
        Number.isFinite(feature.ks_statistic) ? String(feature.ks_statistic) : "Not available",
        Number.isFinite(feature.ks_p_value) ? String(feature.ks_p_value) : "Not available"
      ];
    });
    appendTable(document.getElementById("drift-table-container"),
      "Reported feature drift statistics", ["Feature", "PSI", "KS statistic", "KS p-value"], driftRows);
    content.hidden = false;
    unavailable.hidden = true;
  } catch (error) {
    content.hidden = true;
    unavailable.hidden = false;
  } finally {
    skeleton.hidden = true;
  }
}

// -----------------------------------------------------------------------------
// Batch Tab: In-memory parsing, client-side validation, chunked /predict, & Blob export
// -----------------------------------------------------------------------------
var BATCH_EXAMPLE =
  "datum,Weekday Name,M01AE,N02BA,N02BE,N05B,N05C,R03,R06\n" +
  "2024-01-01,Monday,1.2,0.8,5.4,2.1,0.5,1.0,0.4\n" +
  "2024-01-02,Tuesday,1.5,1.0,4.8,1.9,0.3,1.2,0.5\n" +
  "2024-01-03,Wednesday,2.0,1.1,6.0,2.5,0.8,1.5,0.6";

var batchResults = [];
var batchSortCol = null;
var batchSortAsc = true;

function parseCsv(text) {
  var lines = [];
  var row = [];
  var cell = "";
  var inQuotes = false;
  var i = 0;
  while (i < text.length) {
    var char = text[i];
    var nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        cell += '"';
        i += 2;
        continue;
      }
      inQuotes = !inQuotes;
      i++;
      continue;
    }

    if (!inQuotes && char === ',') {
      row.push(cell.trim());
      cell = "";
      i++;
      continue;
    }

    if (!inQuotes && (char === '\r' || char === '\n')) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      row.push(cell.trim());
      cell = "";
      if (row.length > 1 || (row.length === 1 && row[0] !== "")) {
        lines.push(row);
      }
      row = [];
      i++;
      continue;
    }

    cell += char;
    i++;
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell.trim());
    if (row.length > 1 || (row.length === 1 && row[0] !== "")) {
      lines.push(row);
    }
  }

  return lines;
}

function renderBatchValidationErrors(errors) {
  var container = document.getElementById("batch-validation-container");
  clearChildren(container);
  if (!errors || errors.length === 0) {
    return;
  }
  var table = document.createElement("table");
  var caption = document.createElement("caption");
  caption.textContent = "CSV validation errors (correct these rows to proceed)";
  table.appendChild(caption);

  var thead = document.createElement("thead");
  var headerRow = document.createElement("tr");
  ["Row #", "Field", "Error detail"].forEach(function (col) {
    var th = document.createElement("th");
    th.scope = "col";
    th.textContent = col;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  var tbody = document.createElement("tbody");
  errors.forEach(function (err) {
    var tr = document.createElement("tr");
    [String(err.row), String(err.col), String(err.msg)].forEach(function (val) {
      var td = document.createElement("td");
      td.textContent = val;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

function renderBatchResultsTable(rows) {
  var container = document.getElementById("batch-table-container");
  clearChildren(container);
  if (!rows || rows.length === 0) {
    document.getElementById("batch-results-header").hidden = true;
    return;
  }
  document.getElementById("batch-results-header").hidden = false;

  var table = document.createElement("table");
  var caption = document.createElement("caption");
  caption.textContent = "Batch predictions (click column headers to sort)";
  table.appendChild(caption);

  var headers = [
    { key: "index", label: "Row #" },
    { key: "date", label: "Date" },
    { key: "weekday", label: "Weekday" },
    { key: "prediction", label: "Predicted M01AB" },
    { key: "status", label: "Status" }
  ];

  var thead = document.createElement("thead");
  var headerRow = document.createElement("tr");
  headers.forEach(function (h, idx) {
    var th = document.createElement("th");
    th.scope = "col";
    th.className = "sortable";
    th.tabIndex = 0;
    var arrow = (batchSortCol === h.key) ? (batchSortAsc ? " ▲" : " ▼") : "";
    th.textContent = h.label + arrow;
    th.setAttribute("aria-label", "Sort by " + h.label);

    var triggerSort = function () {
      if (batchSortCol === h.key) {
        batchSortAsc = !batchSortAsc;
      } else {
        batchSortCol = h.key;
        batchSortAsc = true;
      }
      sortAndRenderBatchResults();
    };

    th.addEventListener("click", triggerSort);
    th.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerSort();
      }
    });
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  var tbody = document.createElement("tbody");
  rows.forEach(function (row) {
    var tr = document.createElement("tr");
    [
      String(row.index),
      row.date || "—",
      row.weekday || "—",
      Number.isFinite(row.prediction) ? row.prediction.toFixed(3) : "—",
      row.error ? ("Failed: " + row.error) : "Prediction returned"
    ].forEach(function (text) {
      var td = document.createElement("td");
      td.textContent = text;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

function sortAndRenderBatchResults() {
  if (!batchSortCol) {
    renderBatchResultsTable(batchResults);
    return;
  }
  var sorted = batchResults.slice().sort(function (a, b) {
    var valA = a[batchSortCol];
    var valB = b[batchSortCol];
    if (valA === null || valA === undefined) return 1;
    if (valB === null || valB === undefined) return -1;
    if (typeof valA === "number" && typeof valB === "number") {
      return batchSortAsc ? (valA - valB) : (valB - valA);
    }
    var strA = String(valA).toLowerCase();
    var strB = String(valB).toLowerCase();
    if (strA < strB) return batchSortAsc ? -1 : 1;
    if (strA > strB) return batchSortAsc ? 1 : -1;
    return 0;
  });
  renderBatchResultsTable(sorted);
}

function downloadBatchResultsCsv() {
  if (!batchResults || batchResults.length === 0) {
    return;
  }
  var lines = ["row,datum,weekday,predicted_m01ab,status"];
  batchResults.forEach(function (r) {
    var pred = Number.isFinite(r.prediction) ? r.prediction.toFixed(4) : "";
    var stat = r.error ? ("failed_" + r.error.replace(/[,\n]/g, " ")) : "success";
    lines.push([r.index, r.date, r.weekday, pred, stat].join(","));
  });
  var csvContent = lines.join("\n");
  var blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  var url = URL.createObjectURL(blob);
  var link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "pharmacy_batch_predictions.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function submitBatch() {
  var errorBox = document.getElementById("batch-error");
  var statusText = document.getElementById("batch-status");
  var skeleton = document.getElementById("batch-skeleton");
  var valContainer = document.getElementById("batch-validation-container");
  var tableContainer = document.getElementById("batch-table-container");

  errorBox.hidden = true;
  clearChildren(errorBox);
  clearChildren(valContainer);
  clearChildren(tableContainer);
  document.getElementById("batch-results-header").hidden = true;
  batchResults = [];

  var text = document.getElementById("batch-text-input").value.trim();
  if (!text) {
    errorBox.textContent = "The CSV content is empty. Please upload or paste a CSV.";
    errorBox.hidden = false;
    focusElement(errorBox);
    return;
  }

  var lines = parseCsv(text);
  if (!lines || lines.length === 0) {
    errorBox.textContent = "The CSV content is empty. Please provide at least one data row.";
    errorBox.hidden = false;
    focusElement(errorBox);
    return;
  }

  if (lines.length === 1) {
    errorBox.textContent = "The CSV contains only a header line and no data rows.";
    errorBox.hidden = false;
    focusElement(errorBox);
    return;
  }

  var dataRows = lines.slice(1);
  if (dataRows.length > 500) {
    errorBox.textContent = "CSV exceeds the 500-row limit (found " + dataRows.length + " rows). Maximum allowed is 500 rows.";
    errorBox.hidden = false;
    focusElement(errorBox);
    return;
  }

  var rawHeaders = lines[0];
  var colMap = {};
  for (var h = 0; h < rawHeaders.length; h++) {
    var headerClean = rawHeaders[h].trim();
    colMap[headerClean] = h;
  }

  var datumIdx = -1;
  ["datum", "Datum", "date", "Date"].forEach(function (candidate) {
    if (datumIdx === -1 && colMap[candidate] !== undefined) {
      datumIdx = colMap[candidate];
    }
  });

  if (datumIdx === -1) {
    errorBox.textContent = "Missing required column 'datum' in CSV header. Found columns: " + rawHeaders.join(", ");
    errorBox.hidden = false;
    focusElement(errorBox);
    return;
  }

  // Optional drug and weekday indices
  var weekdayIdx = colMap["Weekday Name"] !== undefined ? colMap["Weekday Name"] : colMap["weekday_name"];
  var drugCols = ["M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"];
  var drugIndices = {};
  drugCols.forEach(function (col) {
    if (colMap[col] !== undefined) {
      drugIndices[col] = colMap[col];
    }
  });

  // Validate each row
  var rowErrors = [];
  var validRecords = [];

  for (var r = 0; r < dataRows.length; r++) {
    var row = dataRows[r];
    var rowNum = r + 1; // 1-indexed row for user presentation

    var dateVal = (row[datumIdx] !== undefined) ? String(row[datumIdx]).trim() : "";
    if (!dateVal) {
      rowErrors.push({ row: rowNum, col: "datum", msg: "Date (datum) is required and cannot be empty." });
    }

    var weekdayVal = null;
    if (weekdayIdx !== undefined && row[weekdayIdx] !== undefined && row[weekdayIdx] !== "") {
      weekdayVal = String(row[weekdayIdx]).trim();
    } else if (dateVal && dateVal.indexOf("-") !== -1) {
      // Derive weekday if date is ISO
      var parts = dateVal.split("-").map(Number);
      if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
        var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
        if (!isNaN(d.getTime())) {
          weekdayVal = WEEKDAYS[d.getUTCDay()];
        }
      }
    }

    var recordObj = {
      datum: dateVal,
      "Weekday Name": weekdayVal
    };

    drugCols.forEach(function (drug) {
      var idx = drugIndices[drug];
      if (idx !== undefined && row[idx] !== undefined && row[idx] !== "") {
        var rawNum = row[idx].trim();
        var num = Number(rawNum);
        if (isNaN(num)) {
          rowErrors.push({ row: rowNum, col: drug, msg: "Must be a valid number, got '" + rawNum + "'." });
          recordObj[drug] = null;
        } else if (num < 0) {
          rowErrors.push({ row: rowNum, col: drug, msg: "Must be >= 0, got " + rawNum + "." });
          recordObj[drug] = null;
        } else {
          recordObj[drug] = num;
        }
      } else {
        recordObj[drug] = null;
      }
    });

    validRecords.push({
      index: rowNum,
      record: recordObj
    });
  }

  if (rowErrors.length > 0) {
    errorBox.textContent = "Found " + rowErrors.length + " validation error(s) in " + dataRows.length + " rows. Correct them below before predicting.";
    errorBox.hidden = false;
    renderBatchValidationErrors(rowErrors);
    focusElement(errorBox);
    return;
  }

  // Send to /predict in chunks of 50
  var button = document.getElementById("batch-submit-button");
  button.disabled = true;
  button.textContent = "Predicting…";
  skeleton.hidden = false;
  showText("batch-status", "Sending " + validRecords.length + " rows in chunks to /predict…");

  var CHUNK_SIZE = 50;
  var collected = [];
  try {
    for (var c = 0; c < validRecords.length; c += CHUNK_SIZE) {
      var chunkSlice = validRecords.slice(c, c + CHUNK_SIZE);
      showText("batch-status", "Predicting rows " + (c + 1) + "–" + Math.min(c + CHUNK_SIZE, validRecords.length) + " of " + validRecords.length + "…");
      var payloadRecords = chunkSlice.map(function (item) { return item.record; });

      var result = await requestJson("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: payloadRecords })
      });

      if (!result.predictions || result.predictions.length !== payloadRecords.length) {
        throw new Error("API returned unexpected predictions count in chunk " + (Math.floor(c / CHUNK_SIZE) + 1));
      }

      chunkSlice.forEach(function (item, idx) {
        collected.push({
          index: item.index,
          date: item.record.datum,
          weekday: item.record["Weekday Name"],
          prediction: Number(result.predictions[idx]),
          error: ""
        });
      });
    }

    batchResults = collected;
    batchSortCol = "index";
    batchSortAsc = true;
    renderBatchResultsTable(batchResults);
    showText("batch-status", "Batch prediction completed successfully for " + batchResults.length + " rows. Values are model predictions, not observed sales.");
    focusElement(document.getElementById("batch-status"));
  } catch (err) {
    errorBox.textContent = "Batch prediction failed: " + err.message;
    errorBox.hidden = false;
    showText("batch-status", "Prediction halted on error.");
    focusElement(errorBox);
  } finally {
    skeleton.hidden = true;
    button.textContent = "Process and predict";
    button.disabled = !apiReady;
  }
}

function fillBatchExample() {
  document.getElementById("batch-text-input").value = BATCH_EXAMPLE;
  document.getElementById("batch-error").hidden = true;
  clearChildren(document.getElementById("batch-validation-container"));
  showText("batch-status", "Synthetic sample CSV loaded (3 rows). Click 'Process and predict'.");
}

function clearBatch() {
  document.getElementById("batch-file-input").value = "";
  document.getElementById("batch-text-input").value = "";
  document.getElementById("batch-error").hidden = true;
  clearChildren(document.getElementById("batch-validation-container"));
  clearChildren(document.getElementById("batch-table-container"));
  document.getElementById("batch-results-header").hidden = true;
  showText("batch-status", "");
  batchResults = [];
}

function handleBatchFileUpload(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function (evt) {
    document.getElementById("batch-text-input").value = evt.target.result;
    showText("batch-status", "File loaded: " + file.name + " (" + file.size + " bytes). Click 'Process and predict'.");
  };
  reader.readAsText(file);
}

buildForm();
initializeTabs();
document.getElementById("check-button").addEventListener("click", checkStatus);
document.getElementById("retry-button").addEventListener("click", checkStatus);
document.getElementById("predict-form").addEventListener("submit", submitPredict);
document.getElementById("example-button").addEventListener("click", fillExample);
document.getElementById("forecast-form").addEventListener("submit", submitForecast);
document.getElementById("batch-submit-button").addEventListener("click", submitBatch);
document.getElementById("batch-example-button").addEventListener("click", fillBatchExample);
document.getElementById("batch-clear-button").addEventListener("click", clearBatch);
document.getElementById("batch-file-input").addEventListener("change", handleBatchFileUpload);
document.getElementById("batch-download-button").addEventListener("click", downloadBatchResultsCsv);
checkStatus();
loadSummary();
