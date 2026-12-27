import { useEffect, useState } from "react";

import {
  Search,
  RefreshCw,
  Network,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import api from "../services/api";
import "../styles/api-pages.css";


function parseJSON(value, fallback) {

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}


export default function Endpoints({ readOnly = false } = {}) {

  const [endpoints, setEndpoints] = useState([]);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);


  async function loadEndpoints() {

    setLoading(true);

    try {

      const response = await api.get(readOnly ? "/report-endpoints" : "/endpoints");

      setEndpoints(response.data.endpoints);
      setError("");

    } catch {

      setError("Unable to load API endpoints.");

    } finally {

      setLoading(false);

    }
  }


  useEffect(() => {
    const controller = new AbortController();
    api.get(readOnly ? "/report-endpoints" : "/endpoints", { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setEndpoints(response.data.endpoints);
        setError("");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Unable to load API endpoints.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [readOnly]);


  const filteredEndpoints = endpoints.filter((endpoint) => {

    const query = search.toLowerCase();

    const matchesSearch =
      endpoint.path.toLowerCase().includes(query) ||
      endpoint.api_name?.toLowerCase().includes(query);

    const matchesMethod =
      method === "ALL" || endpoint.method === method;

    return matchesSearch && matchesMethod;
  });


  const getCount = endpoints.filter(
    (endpoint) => endpoint.method === "GET"
  ).length;


  return (
    <div className="api-page">

      <div className="head">

        <div>

          <h1>Endpoints</h1>

          <p className="sub">
            Explore imported API endpoints and parameters.
          </p>

        </div>

        <button
          className="btn"
          onClick={loadEndpoints}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>

      </div>


      <div className="endpoint-metrics">

        <div className="card kpi">

          <p className="sub">Total endpoints</p>
          <div className="v">{endpoints.length}</div>

        </div>

        <div className="card kpi">

          <p className="sub">GET endpoints</p>
          <div className="v">{getCount}</div>

        </div>

        <div className="card kpi">

          <p className="sub">Other methods</p>

          <div className="v">
            {endpoints.length - getCount}
          </div>

        </div>

      </div>


      <section className="card">

        <h2>
          <i />
          API endpoint inventory
        </h2>

        <div className="endpoint-toolbar">

          <div className="search-field">

            <Search size={18} />

            <input
              placeholder="Search endpoints..."
              aria-label="Search endpoints"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

          </div>

          <select
            className="api-input method-filter"
            aria-label="Filter by HTTP method"
            value={method}
            onChange={(event) =>
              setMethod(event.target.value)
            }
          >

            <option value="ALL">All methods</option>

            {[
              "GET",
              "POST",
              "PUT",
              "PATCH",
              "DELETE",
              "HEAD",
              "OPTIONS",
              "TRACE"
            ].map((item) => (

              <option key={item} value={item}>
                {item}
              </option>

            ))}

          </select>

        </div>


        {error && (
          <div className="api-alert api-error">
            {error}
          </div>
        )}


        <div className="tablewrap">

          <table>

            <thead>

              <tr>
                <th>Method</th>
                <th>Endpoint</th>
                <th>API</th>
                <th>Parameters</th>
                <th>Details</th>
              </tr>

            </thead>

            <tbody>

              {filteredEndpoints.map((endpoint) => {

                const parameters = parseJSON(
                  endpoint.parameters,
                  []
                );

                return (

                  <tr key={endpoint.id}>

                    <td>

                      <span
                        className={
                          `method-badge method-${endpoint.method.toLowerCase()}`
                        }
                      >
                        {endpoint.method}
                      </span>

                    </td>

                    <td className="mono">
                      {endpoint.path}
                    </td>

                    <td>{endpoint.api_name}</td>

                    <td>{readOnly ? "—" : parameters.length}</td>

                    <td>

                      <button
                        className="detail-button"
                        aria-expanded={selected?.id === endpoint.id}
                        aria-label={`Details for ${endpoint.method} ${endpoint.path}`}
                        onClick={() =>
                          setSelected(
                            selected?.id === endpoint.id
                              ? null
                              : endpoint
                          )
                        }
                      >

                        {selected?.id === endpoint.id
                          ? <ChevronUp size={18} />
                          : <ChevronDown size={18} />}

                      </button>

                    </td>

                  </tr>

                );
              })}

            </tbody>

          </table>

        </div>


        {!filteredEndpoints.length && !error && (

          <div className="empty-state">

            <Network size={30} />

            <p>
              {loading
                ? "Loading endpoints..."
                : "No matching endpoints found."}
            </p>

          </div>

        )}

      </section>


      {selected && (

        <section className="card api-section">

          <h2>
            <i />
            Endpoint details
          </h2>

          <div className="endpoint-detail-title">

            <span
              className={
                `method-badge method-${selected.method.toLowerCase()}`
              }
            >
              {selected.method}
            </span>

            <strong className="mono">
              {selected.path}
            </strong>

          </div>

          <p className="sub">
            Target: {selected.base_url}
          </p>

          {readOnly ? <p className="sub">Detailed request schemas are available in the local laboratory.</p> : <>
          <h3 className="detail-heading">Parameters</h3>

          <pre className="json-preview">

            {JSON.stringify(
              parseJSON(selected.parameters, []),
              null,
              2
            )}

          </pre>

          <h3 className="detail-heading">Request body</h3>

          <pre className="json-preview">

            {JSON.stringify(
              parseJSON(selected.request_body, null),
              null,
              2
            )}

          </pre>

          <h3 className="detail-heading">Security requirements</h3>

          <pre className="json-preview">

            {JSON.stringify(
              parseJSON(selected.security, []),
              null,
              2
            )}

          </pre>
          </>}

        </section>

      )}

    </div>
  );
}
