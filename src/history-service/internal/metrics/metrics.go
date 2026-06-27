// Package metrics wires up the Prometheus /metrics endpoint for
// history-service. It uses the default Registry so a single scrape
// returns both Go runtime metrics and any service-specific counters
// registered via prometheus.NewCounter etc.
package metrics

import (
	"net/http"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

// Handler returns an http.Handler that serves /metrics in Prometheus
// text format. It is exported so callers can mount it under any path
// or wrap it with extra middleware.
func Handler() http.Handler {
	return promhttp.HandlerFor(prometheus.DefaultRegisterer.(*prometheus.Registry), promhttp.HandlerOpts{})
}
